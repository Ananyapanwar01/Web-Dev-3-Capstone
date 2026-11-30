const config = require('../config/env');
const { Attendance, Student, Course, Section, Enrolment } = require('../models');
const { ROLES, ENROLMENT_STATUS } = require('../constants');
const ApiError = require('../utils/ApiError');
const { toObjectId, normalizeDate, endOfTodayUTC } = require('../utils/helpers');
const { getPagination, buildMeta } = require('../utils/pagination');
const { isFacultyAssigned, attendanceScope } = require('./accessService');
const { appEvents, EVENTS } = require('../events/eventEmitter');

// Attendance % = attended / total * 100, rounded to 2 decimals. 0 classes => 0%.
// The client never sends a percentage; it is always calculated here or in an aggregation.
function calculatePercentage(attended, total) {
  if (!total) return 0;
  return Math.round((attended / total) * 10000) / 100;
}

// Query string -> MongoDB filter (ObjectIds are cast because aggregation needs real ObjectIds).
function buildFilters(query = {}) {
  const filter = {};
  if (query.courseId) filter.courseId = toObjectId(query.courseId);
  if (query.sectionId) filter.sectionId = toObjectId(query.sectionId);
  if (query.studentId) filter.studentId = toObjectId(query.studentId);
  if (query.status) filter.status = query.status;
  if (query.from || query.to) {
    filter.sessionDate = {};
    if (query.from) filter.sessionDate.$gte = normalizeDate(query.from);
    if (query.to) filter.sessionDate.$lte = normalizeDate(query.to);
  }
  return filter;
}

// Fires "attendance-updated" for each record so the student gets a real-time notification.
async function notifyAttendance(records, action) {
  try {
    const students = await Student.find({ _id: { $in: records.map((r) => r.studentId) } }).select('userId').lean();
    const userByStudent = new Map(students.map((s) => [String(s._id), s.userId]));
    records.forEach((r) => {
      appEvents.emit(EVENTS.ATTENDANCE_UPDATED, {
        userId: String(userByStudent.get(String(r.studentId))),
        action,
        attendance: {
          id: String(r._id), courseId: String(r.courseId), sectionId: String(r.sectionId),
          sessionDate: r.sessionDate, sessionNumber: r.sessionNumber, status: r.status,
        },
      });
    });
  } catch (err) {
    console.error('Could not emit attendance event:', err.message); // never break the request
  }
}

// Faculty marks attendance for a whole class in one request.
async function markAttendance(profile, body) {
  const { courseId, sectionId, records } = body;
  const sessionNumber = body.sessionNumber || 1;
  const sessionDate = normalizeDate(body.sessionDate);

  // 1) references exist
  const [course, section] = await Promise.all([Course.exists({ _id: courseId }), Section.exists({ _id: sectionId })]);
  if (!course) throw ApiError.notFound('Course not found');
  if (!section) throw ApiError.notFound('Section not found');

  // 2) faculty is assigned to this course + section
  if (!(await isFacultyAssigned(profile._id, courseId, sectionId))) {
    throw ApiError.forbidden('You are not assigned to this course and section');
  }

  // 3) date and records sanity
  if (sessionDate > endOfTodayUTC()) throw ApiError.badRequest('Cannot mark attendance for a future date');
  const studentIds = records.map((r) => String(r.studentId));
  if (new Set(studentIds).size !== studentIds.length) throw ApiError.badRequest('Duplicate studentId in records');

  // 4) every student must be actively enrolled in this course + section
  const enrolled = await Enrolment.find({ courseId, sectionId, status: ENROLMENT_STATUS.ACTIVE, studentId: { $in: studentIds } }).distinct('studentId');
  const enrolledSet = new Set(enrolled.map(String));
  const notEnrolled = studentIds.filter((id) => !enrolledSet.has(id));
  if (notEnrolled.length) {
    throw ApiError.badRequest('Some students are not actively enrolled in this course and section', notEnrolled.map((id) => ({ studentId: id })));
  }

  // 5) no duplicate for the same class session
  const existing = await Attendance.find({ courseId, sessionDate, sessionNumber, studentId: { $in: studentIds } }).distinct('studentId');
  if (existing.length) {
    throw ApiError.conflict('Attendance already marked for this session', existing.map((id) => ({ studentId: String(id) })));
  }

  const created = await Attendance.insertMany(
    records.map((r) => ({ studentId: r.studentId, courseId, sectionId, facultyId: profile._id, sessionDate, sessionNumber, status: r.status }))
  );
  await notifyAttendance(created, 'marked');
  return created;
}

// Correct a record. Admin: any time. Faculty: assigned course/section, inside the correction window.
// Every change is appended to record.history (audit trail).
async function updateAttendance(user, profile, id, { status, reason }) {
  const record = await Attendance.findById(id);
  if (!record) throw ApiError.notFound('Attendance record not found');

  if (user.role === ROLES.FACULTY) {
    if (!(await isFacultyAssigned(profile._id, record.courseId, record.sectionId))) {
      throw ApiError.forbidden('You are not assigned to this course and section');
    }
    const ageInDays = (Date.now() - record.sessionDate.getTime()) / 86400000;
    if (ageInDays > config.correctionWindowDays) {
      throw ApiError.forbidden(`Correction window of ${config.correctionWindowDays} days has expired. Ask an administrator`);
    }
  }
  if (record.status === status) throw ApiError.badRequest(`Record is already '${status}'`);

  record.history.push({ previousStatus: record.status, newStatus: status, changedBy: user._id, reason });
  record.status = status;
  await record.save();
  await notifyAttendance([record], 'corrected');
  return record;
}

// Paginated list, always restricted by the caller's scope (see accessService.attendanceScope).
async function listAttendance(user, profile, query, forced = {}) {
  if (user.role === ROLES.STUDENT && query.studentId && String(query.studentId) !== String(profile._id)) {
    throw ApiError.forbidden('You can only view your own attendance');
  }
  const { page, limit, skip } = getPagination(query);
  const filter = { $and: [await attendanceScope(user, profile), buildFilters({ ...query, ...forced })] };

  const [items, total] = await Promise.all([
    Attendance.find(filter)
      .populate({ path: 'studentId', select: 'studentId userId', populate: { path: 'userId', select: 'name' } })
      .populate('courseId', 'courseName courseCode')
      .populate('sectionId', 'sectionName sectionCode')
      .sort({ sessionDate: -1, sessionNumber: -1 })
      .skip(skip).limit(limit),
    Attendance.countDocuments(filter),
  ]);
  return { items, meta: buildMeta(page, limit, total) };
}

async function listByStudent(user, profile, studentId, query) {
  if (user.role === ROLES.STUDENT && String(profile._id) !== String(studentId)) {
    throw ApiError.forbidden('You can only view your own attendance');
  }
  if (!(await Student.exists({ _id: studentId }))) throw ApiError.notFound('Student not found');
  return listAttendance(user, profile, query, { studentId });
}

async function listByCourse(user, profile, courseId, query) {
  if (!(await Course.exists({ _id: courseId }))) throw ApiError.notFound('Course not found');
  if (user.role === ROLES.FACULTY && !(await isFacultyAssigned(profile._id, courseId))) {
    throw ApiError.forbidden('You are not assigned to this course');
  }
  return listAttendance(user, profile, query, { courseId });
}

module.exports = {
  calculatePercentage, buildFilters, markAttendance, updateAttendance,
  listAttendance, listByStudent, listByCourse,
};
