// "Who may see/do what" helpers shared by controllers, services and sockets.
const { Student, Faculty, TeachingAssignment, Enrolment } = require('../models');
const { ROLES, ENROLMENT_STATUS } = require('../constants');
const { uniqueIds } = require('../utils/helpers');

async function getProfile(user) {
  if (user.role === ROLES.STUDENT) return Student.findOne({ userId: user._id });
  if (user.role === ROLES.FACULTY) return Faculty.findOne({ userId: user._id });
  return null; // admins have no profile
}

const getAssignments = (facultyId) => TeachingAssignment.find({ facultyId }).lean();

async function getFacultyCourseIds(facultyId) {
  return uniqueIds((await getAssignments(facultyId)).map((a) => a.courseId));
}

async function getFacultySectionIds(facultyId) {
  return uniqueIds((await getAssignments(facultyId)).map((a) => a.sectionId));
}

// Is this faculty member assigned to the course (and, if given, the section)?
async function isFacultyAssigned(facultyId, courseId, sectionId) {
  const query = { facultyId, courseId };
  if (sectionId) query.sectionId = sectionId;
  return Boolean(await TeachingAssignment.exists(query));
}

const getStudentEnrolments = (studentId) =>
  Enrolment.find({ studentId, status: ENROLMENT_STATUS.ACTIVE }).lean();

// Course ids this user may see. null means "all" (admin).
async function getVisibleCourseIds(user, profile) {
  if (user.role === ROLES.ADMIN) return null;
  if (user.role === ROLES.FACULTY) return getFacultyCourseIds(profile._id);
  return uniqueIds((await getStudentEnrolments(profile._id)).map((e) => e.courseId));
}

// Section ids this user may see. null means "all" (admin).
async function getVisibleSectionIds(user, profile) {
  if (user.role === ROLES.ADMIN) return null;
  if (user.role === ROLES.FACULTY) return getFacultySectionIds(profile._id);
  const enrolments = await getStudentEnrolments(profile._id);
  return uniqueIds([profile.sectionId, ...enrolments.map((e) => e.sectionId)]);
}

// A MongoDB filter that limits Attendance documents to what this user may read.
//   admin   -> everything
//   student -> only their own records
//   faculty -> only (course, section) pairs they are assigned to
async function attendanceScope(user, profile) {
  if (user.role === ROLES.ADMIN) return {};
  if (user.role === ROLES.STUDENT) return { studentId: profile._id };
  const assignments = await getAssignments(profile._id);
  if (!assignments.length) return { _id: { $in: [] } }; // matches nothing
  return { $or: assignments.map((a) => ({ courseId: a.courseId, sectionId: a.sectionId })) };
}

// Socket.IO rooms this user joins on connection.
async function computeSocketRooms(user, profile) {
  const rooms = ['university', `user:${user.id}`];
  if (user.role === ROLES.ADMIN) rooms.push('role:admin');
  if (user.role !== ROLES.ADMIN) {
    const [courseIds, sectionIds] = await Promise.all([
      getVisibleCourseIds(user, profile), getVisibleSectionIds(user, profile),
    ]);
    courseIds.forEach((id) => rooms.push(`course:${id}`));
    sectionIds.forEach((id) => rooms.push(`section:${id}`));
  }
  return rooms;
}

module.exports = {
  getProfile, getAssignments, getFacultyCourseIds, getFacultySectionIds, isFacultyAssigned,
  getVisibleCourseIds, getVisibleSectionIds, attendanceScope, computeSocketRooms,
};
