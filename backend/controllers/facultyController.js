const { Faculty, User, TeachingAssignment, Enrolment } = require('../models');
const { ROLES } = require('../constants');
const userService = require('../services/userService');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta } = require('../utils/pagination');
const { containsRegex, exactRegex, pick } = require('../utils/helpers');

const withUser = (query) => query.populate('userId', 'name email isActive role');

const loadFaculty = async (id) => {
  const faculty = await withUser(Faculty.findById(id));
  if (!faculty) throw ApiError.notFound('Faculty member not found');
  return faculty;
};

exports.createFaculty = asyncHandler(async (req, res) => {
  const { profile } = await userService.createFaculty(req.body);
  ApiResponse.send(res, 201, 'Faculty member created', await loadFaculty(profile._id));
});

exports.listFaculty = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { search, department } = req.query;
  const filter = {};
  if (department) filter.department = exactRegex(department);
  if (search) {
    const rx = containsRegex(search);
    const userIds = await User.find({ role: ROLES.FACULTY, name: rx }).distinct('_id');
    filter.$or = [{ facultyId: rx }, { userId: { $in: userIds } }];
  }
  const [items, total] = await Promise.all([
    withUser(Faculty.find(filter)).sort({ facultyId: 1 }).skip(skip).limit(limit), Faculty.countDocuments(filter),
  ]);
  ApiResponse.send(res, 200, 'Faculty fetched', items, buildMeta(page, limit, total));
});

// Faculty: only their own record. Admin: anyone.
exports.getFaculty = asyncHandler(async (req, res) => {
  if (req.user.role === ROLES.FACULTY && String(req.profile._id) !== req.params.id) {
    throw ApiError.forbidden('You can only access your own record');
  }
  const faculty = await loadFaculty(req.params.id);
  const assignments = await TeachingAssignment.find({ facultyId: faculty._id })
    .populate('courseId', 'courseName courseCode').populate('sectionId', 'sectionName sectionCode');
  ApiResponse.send(res, 200, 'Faculty member fetched', { faculty, assignments });
});

exports.updateFaculty = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findById(req.params.id);
  if (!faculty) throw ApiError.notFound('Faculty member not found');
  await userService.updateAccount(
    faculty, pick(req.body, ['name', 'email', 'password', 'isActive']),
    pick(req.body, ['facultyId', 'phone', 'department', 'designation'])
  );
  ApiResponse.send(res, 200, 'Faculty member updated', await loadFaculty(faculty._id));
});

exports.deleteFaculty = asyncHandler(async (req, res) => {
  const faculty = await Faculty.findById(req.params.id);
  if (!faculty) throw ApiError.notFound('Faculty member not found');
  await userService.deactivateUser(faculty.userId);
  ApiResponse.send(res, 200, 'Faculty account deactivated');
});

// Courses (with section and student count) assigned to the logged-in faculty member.
exports.myCourses = asyncHandler(async (req, res) => {
  const assignments = await TeachingAssignment.find({ facultyId: req.profile._id })
    .populate('courseId', 'courseName courseCode department credits')
    .populate('sectionId', 'sectionName sectionCode').lean();

  const result = await Promise.all(assignments.map(async (a) => ({
    assignmentId: a._id,
    course: a.courseId,
    section: a.sectionId,
    enrolledStudents: await Enrolment.countDocuments({ courseId: a.courseId._id, sectionId: a.sectionId._id, status: 'active' }),
  })));
  ApiResponse.send(res, 200, 'Assigned courses fetched', result);
});
