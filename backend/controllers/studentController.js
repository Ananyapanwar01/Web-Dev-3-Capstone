const { Student, User } = require('../models');
const { ROLES } = require('../constants');
const userService = require('../services/userService');
const enrolmentService = require('../services/enrolmentService');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta } = require('../utils/pagination');
const { containsRegex, exactRegex, pick } = require('../utils/helpers');

const withRelations = (query) => query
  .populate('userId', 'name email isActive role')
  .populate('sectionId', 'sectionName sectionCode');

const loadStudent = async (id) => {
  const student = await withRelations(Student.findById(id));
  if (!student) throw ApiError.notFound('Student not found');
  return student;
};

// Admin: any student. Student: only themselves.
const assertCanAccess = (req) => {
  if (req.user.role === ROLES.STUDENT && String(req.profile._id) !== req.params.id) {
    throw ApiError.forbidden('You can only access your own record');
  }
};

exports.createStudent = asyncHandler(async (req, res) => {
  const { profile } = await userService.createStudent(req.body);
  ApiResponse.send(res, 201, 'Student created', await loadStudent(profile._id));
});

exports.listStudents = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { search, department, sectionId, academicYear, isActive } = req.query;
  const filter = {};
  if (department) filter.department = exactRegex(department);
  if (sectionId) filter.sectionId = sectionId;
  if (academicYear) filter.academicYear = academicYear;
  if (isActive !== undefined) filter.userId = { $in: await User.find({ role: ROLES.STUDENT, isActive }).distinct('_id') };
  if (search) {
    const rx = containsRegex(search);
    const userIds = await User.find({ role: ROLES.STUDENT, name: rx }).distinct('_id');
    filter.$or = [{ studentId: rx }, { userId: { $in: userIds } }];
  }

  const [items, total] = await Promise.all([
    withRelations(Student.find(filter)).sort({ studentId: 1 }).skip(skip).limit(limit),
    Student.countDocuments(filter),
  ]);
  ApiResponse.send(res, 200, 'Students fetched', items, buildMeta(page, limit, total));
});

exports.getStudent = asyncHandler(async (req, res) => {
  assertCanAccess(req);
  ApiResponse.send(res, 200, 'Student fetched', await loadStudent(req.params.id));
});

exports.updateStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw ApiError.notFound('Student not found');
  const profilePatch = pick(req.body, ['studentId', 'phone', 'department', 'academicYear', 'sectionId']);
  await userService.assertSectionExists(profilePatch.sectionId);
  await userService.updateAccount(student, pick(req.body, ['name', 'email', 'password', 'isActive']), profilePatch);
  ApiResponse.send(res, 200, 'Student updated', await loadStudent(student._id));
});

// "Delete" deactivates the account so attendance history is preserved.
exports.deleteStudent = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw ApiError.notFound('Student not found');
  await userService.deactivateUser(student.userId);
  ApiResponse.send(res, 200, 'Student account deactivated');
});

exports.getStudentCourses = asyncHandler(async (req, res) => {
  assertCanAccess(req);
  if (!(await Student.exists({ _id: req.params.id }))) throw ApiError.notFound('Student not found');
  ApiResponse.send(res, 200, 'Courses fetched', await enrolmentService.getStudentCourses(req.params.id));
});
