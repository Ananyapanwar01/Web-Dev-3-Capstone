// Reports built with MongoDB aggregation pipelines.
const config = require('../config/env');
const { Attendance, Enrolment, Section, Student, User, Course, TeachingAssignment } = require('../models');
const { ROLES } = require('../constants');
const ApiError = require('../utils/ApiError');
const { getPagination, buildMeta } = require('../utils/pagination');
const { attendanceScope, getFacultyCourseIds, getFacultySectionIds } = require('./accessService');
const { buildFilters, calculatePercentage } = require('./attendanceService');

const isPresent = { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] };
const percentOf = (attended, total) => ({ $round: [{ $multiply: [{ $divide: [attended, total] }, 100] }, 2] });

// REPORT 1 - Subject-wise attendance summary.
// $match (scope + filters) -> $group per course -> $addFields percentage -> $lookup course -> $project
async function attendanceSummary(user, profile, query = {}) {
  const match = { $and: [await attendanceScope(user, profile), buildFilters(query)] };

  const subjects = await Attendance.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$courseId',
        totalRecords: { $sum: 1 },
        attended: { $sum: isPresent },
        students: { $addToSet: '$studentId' },
        sessions: { $addToSet: { date: '$sessionDate', number: '$sessionNumber', section: '$sectionId' } },
      },
    },
    { $addFields: { percentage: percentOf('$attended', '$totalRecords') } }, // totalRecords >= 1 inside a group
    { $lookup: { from: Course.collection.name, localField: '_id', foreignField: '_id', as: 'course' } },
    { $unwind: '$course' },
    {
      $project: {
        _id: 0, courseId: '$_id', courseName: '$course.courseName', courseCode: '$course.courseCode',
        totalClasses: { $size: '$sessions' }, totalRecords: 1, attended: 1,
        absent: { $subtract: ['$totalRecords', '$attended'] }, percentage: 1, studentCount: { $size: '$students' },
      },
    },
    { $sort: { courseCode: 1 } },
  ]);

  const attended = subjects.reduce((sum, s) => sum + s.attended, 0);
  const records = subjects.reduce((sum, s) => sum + s.totalRecords, 0);
  const threshold = query.threshold ?? config.attendanceThreshold;
  return {
    threshold,
    subjects: subjects.map((s) => ({ ...s, belowThreshold: s.percentage < threshold })),
    overall: { totalRecords: records, attended, percentage: calculatePercentage(attended, records) },
  };
}

// REPORT 2 - Students below the attendance threshold (per student, per course), paginated with $facet.
async function lowAttendance(user, profile, query = {}) {
  const threshold = query.threshold ?? config.attendanceThreshold;
  const { page, limit, skip } = getPagination(query);
  const match = { $and: [await attendanceScope(user, profile), buildFilters(query)] };

  const [result] = await Attendance.aggregate([
    { $match: match },
    { $group: { _id: { studentId: '$studentId', courseId: '$courseId' }, totalClasses: { $sum: 1 }, attended: { $sum: isPresent } } },
    { $addFields: { percentage: percentOf('$attended', '$totalClasses') } },
    { $match: { percentage: { $lt: threshold } } },
    { $lookup: { from: Student.collection.name, localField: '_id.studentId', foreignField: '_id', as: 'student' } },
    { $unwind: '$student' },
    { $lookup: { from: User.collection.name, localField: 'student.userId', foreignField: '_id', as: 'user' } },
    { $unwind: '$user' },
    { $lookup: { from: Course.collection.name, localField: '_id.courseId', foreignField: '_id', as: 'course' } },
    { $unwind: '$course' },
    {
      $project: {
        _id: 0, studentProfileId: '$student._id', studentId: '$student.studentId', name: '$user.name', email: '$user.email',
        courseId: '$course._id', courseCode: '$course.courseCode', courseName: '$course.courseName',
        totalClasses: 1, attended: 1, percentage: 1,
      },
    },
    { $sort: { percentage: 1, studentId: 1 } },
    { $facet: { data: [{ $skip: skip }, { $limit: limit }], total: [{ $count: 'count' }] } },
  ]);

  const total = result.total[0]?.count || 0;
  return { threshold, items: result.data, meta: buildMeta(page, limit, total) };
}

// REPORT 3 - Active enrolment count per course.
async function courseEnrolments(user, profile) {
  const match = { status: 'active' };
  if (user.role === ROLES.FACULTY) match.courseId = { $in: await getFacultyCourseIds(profile._id) };

  return Enrolment.aggregate([
    { $match: match },
    { $group: { _id: '$courseId', enrolledStudents: { $sum: 1 }, sections: { $addToSet: '$sectionId' } } },
    { $lookup: { from: Course.collection.name, localField: '_id', foreignField: '_id', as: 'course' } },
    { $unwind: '$course' },
    {
      $project: {
        _id: 0, courseId: '$_id', courseCode: '$course.courseCode', courseName: '$course.courseName',
        department: '$course.department', enrolledStudents: 1, sectionCount: { $size: '$sections' },
      },
    },
    { $sort: { enrolledStudents: -1, courseCode: 1 } },
  ]);
}

// REPORT 4 - Section-wise summary (students, courses, faculty, active enrolments).
async function sectionSummary(user, profile) {
  const match = {};
  if (user.role === ROLES.FACULTY) match._id = { $in: await getFacultySectionIds(profile._id) };

  return Section.aggregate([
    { $match: match },
    { $lookup: { from: Student.collection.name, localField: '_id', foreignField: 'sectionId', as: 'students' } },
    { $lookup: { from: TeachingAssignment.collection.name, localField: '_id', foreignField: 'sectionId', as: 'assignments' } },
    { $lookup: { from: Enrolment.collection.name, localField: '_id', foreignField: 'sectionId', as: 'enrolments' } },
    {
      $project: {
        _id: 0, sectionId: '$_id', sectionCode: 1, sectionName: 1, department: 1, academicYear: 1,
        studentCount: { $size: '$students' },
        courseCount: { $size: { $setUnion: ['$assignments.courseId', []] } },
        facultyCount: { $size: { $setUnion: ['$assignments.facultyId', []] } },
        activeEnrolments: { $size: { $filter: { input: '$enrolments', as: 'e', cond: { $eq: ['$$e.status', 'active'] } } } },
      },
    },
    { $sort: { sectionCode: 1 } },
  ]);
}

// Used by GET /attendance/summary/:studentId (the caller's scope is applied inside attendanceSummary).
async function studentSummary(user, profile, studentId, query = {}) {
  if (user.role === ROLES.STUDENT && String(profile._id) !== String(studentId)) {
    throw ApiError.forbidden('You can only view your own attendance');
  }
  if (!(await Student.exists({ _id: studentId }))) throw ApiError.notFound('Student not found');
  return attendanceSummary(user, profile, { ...query, studentId });
}

module.exports = { attendanceSummary, lowAttendance, courseEnrolments, sectionSummary, studentSummary };
