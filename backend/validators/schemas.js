const Joi = require('joi');
const { ROLES, ATTENDANCE_STATUS, TARGET_TYPES, ENROLMENT_STATUS } = require('../constants');

const objectId = Joi.string().hex().length(24);
const email = Joi.string().email({ tlds: { allow: false } }).lowercase().trim();
const password = Joi.string().pattern(/^(?=.*[A-Za-z])(?=.*\d).{8,64}$/)
  .messages({ 'string.pattern.base': 'Password must be 8-64 characters and include a letter and a number' });
const phone = Joi.string().pattern(/^[0-9+\-\s]{7,15}$/).messages({ 'string.pattern.base': 'Invalid phone number' });
const name = Joi.string().trim().min(2).max(100);
const academicYear = Joi.number().integer().min(1).max(8);
const paging = { page: Joi.number().integer().min(1), limit: Joi.number().integer().min(1).max(100) };
const param = (key) => Joi.object({ [key]: objectId.required() });

const studentFields = {
  studentId: Joi.string().trim().min(3).max(20),
  phone, academicYear, sectionId: objectId,
  department: Joi.string().trim().max(80),
};
const facultyFields = {
  facultyId: Joi.string().trim().min(2).max(20),
  phone, department: Joi.string().trim().max(80), designation: Joi.string().trim().max(80),
};

module.exports = {
  // ---------- params ----------
  idParam: param('id'),
  studentIdParam: param('studentId'),
  courseIdParam: param('courseId'),

  // ---------- auth ----------
  register: Joi.object({
    name: name.required(), email: email.required(), password: password.required(),
    studentId: studentFields.studentId.required(), department: studentFields.department.required(),
    academicYear: academicYear.required(), phone, sectionId: objectId,
  }),
  login: Joi.object({ email: email.required(), password: Joi.string().required() }),
  refreshToken: Joi.object({ refreshToken: Joi.string().required() }),

  // ---------- users ----------
  createAdmin: Joi.object({ name: name.required(), email: email.required(), password: password.required() }),
  updateUser: Joi.object({ name, email, password, isActive: Joi.boolean() }).min(1),
  updateMe: Joi.object({ name, phone, password, currentPassword: Joi.string() }).min(1).with('password', 'currentPassword'),
  userListQuery: Joi.object({ ...paging, search: Joi.string().trim(), role: Joi.string().valid(...Object.values(ROLES)), isActive: Joi.boolean() }),

  // ---------- students ----------
  createStudent: Joi.object({
    name: name.required(), email: email.required(), password: password.required(),
    studentId: studentFields.studentId.required(), department: studentFields.department.required(),
    academicYear: academicYear.required(), phone, sectionId: objectId,
  }),
  updateStudent: Joi.object({
    name, email, password, isActive: Joi.boolean(), ...studentFields, sectionId: objectId.allow(null),
  }).min(1),
  studentListQuery: Joi.object({
    ...paging, search: Joi.string().trim(), department: Joi.string().trim(), sectionId: objectId,
    academicYear, isActive: Joi.boolean(),
  }),

  // ---------- faculty ----------
  createFaculty: Joi.object({
    name: name.required(), email: email.required(), password: password.required(),
    facultyId: facultyFields.facultyId.required(), department: facultyFields.department.required(),
    designation: facultyFields.designation.required(), phone,
  }),
  updateFaculty: Joi.object({ name, email, password, isActive: Joi.boolean(), ...facultyFields }).min(1),
  facultyListQuery: Joi.object({ ...paging, search: Joi.string().trim(), department: Joi.string().trim() }),

  // ---------- courses / sections / assignments ----------
  createCourse: Joi.object({
    courseName: Joi.string().trim().max(150).required(), courseCode: Joi.string().trim().max(20).required(),
    description: Joi.string().trim().max(2000).allow(''), department: Joi.string().trim().required(),
    credits: Joi.number().integer().min(1).max(10), academicYear,
  }),
  updateCourse: Joi.object({
    courseName: Joi.string().trim().max(150), courseCode: Joi.string().trim().max(20),
    description: Joi.string().trim().max(2000).allow(''), department: Joi.string().trim(),
    credits: Joi.number().integer().min(1).max(10), academicYear,
  }).min(1),
  courseListQuery: Joi.object({ ...paging, search: Joi.string().trim(), department: Joi.string().trim() }),
  courseStudentsQuery: Joi.object({ ...paging, sectionId: objectId }),

  createSection: Joi.object({
    sectionName: Joi.string().trim().max(100).required(), sectionCode: Joi.string().trim().max(20).required(),
    department: Joi.string().trim().required(), academicYear: academicYear.required(),
  }),
  updateSection: Joi.object({
    sectionName: Joi.string().trim().max(100), sectionCode: Joi.string().trim().max(20),
    department: Joi.string().trim(), academicYear,
  }).min(1),
  sectionListQuery: Joi.object({ ...paging, search: Joi.string().trim(), department: Joi.string().trim() }),

  createAssignment: Joi.object({ facultyId: objectId.required(), courseId: objectId.required(), sectionId: objectId.required() }),
  assignmentListQuery: Joi.object({ ...paging, facultyId: objectId, courseId: objectId, sectionId: objectId }),

  // ---------- enrolments ----------
  createEnrolment: Joi.object({ studentId: objectId.required(), courseId: objectId.required(), sectionId: objectId }),
  enrolmentListQuery: Joi.object({
    ...paging, studentId: objectId, courseId: objectId, sectionId: objectId,
    status: Joi.string().valid(...Object.values(ENROLMENT_STATUS)),
  }),

  // ---------- attendance ----------
  markAttendance: Joi.object({
    courseId: objectId.required(), sectionId: objectId.required(),
    sessionDate: Joi.date().iso().required(), sessionNumber: Joi.number().integer().min(1).max(10),
    records: Joi.array().min(1).max(500).items(Joi.object({
      studentId: objectId.required(), status: Joi.string().valid(...Object.values(ATTENDANCE_STATUS)).required(),
    })).required(),
  }),
  updateAttendance: Joi.object({
    status: Joi.string().valid(...Object.values(ATTENDANCE_STATUS)).required(),
    reason: Joi.string().trim().min(3).max(500).required(),
  }),
  attendanceQuery: Joi.object({
    ...paging, courseId: objectId, sectionId: objectId, studentId: objectId,
    status: Joi.string().valid(...Object.values(ATTENDANCE_STATUS)), from: Joi.date().iso(), to: Joi.date().iso(),
  }),

  // ---------- announcements ----------
  createAnnouncement: Joi.object({
    title: Joi.string().trim().min(3).max(150).required(),
    content: Joi.string().trim().min(1).max(5000).required(),
    targetType: Joi.string().valid(...Object.values(TARGET_TYPES)).required(),
    courseId: objectId.when('targetType', { is: TARGET_TYPES.COURSE, then: Joi.required(), otherwise: Joi.forbidden() }),
    sectionId: objectId.when('targetType', { is: TARGET_TYPES.SECTION, then: Joi.required(), otherwise: Joi.forbidden() }),
  }),
  updateAnnouncement: Joi.object({
    title: Joi.string().trim().min(3).max(150), content: Joi.string().trim().min(1).max(5000),
  }).min(1),
  announcementQuery: Joi.object({ ...paging, targetType: Joi.string().valid(...Object.values(TARGET_TYPES)) }),

  // ---------- reports ----------
  reportQuery: Joi.object({
    ...paging, threshold: Joi.number().min(0).max(100), courseId: objectId, sectionId: objectId, studentId: objectId,
  }),
};
