const { Course, TeachingAssignment, Enrolment, Attendance, Announcement } = require('../models');
const { ROLES } = require('../constants');
const { getVisibleCourseIds } = require('../services/accessService');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta } = require('../utils/pagination');
const { containsRegex, exactRegex } = require('../utils/helpers');

exports.createCourse = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 201, 'Course created', await Course.create(req.body));
});

// Admin sees all courses, faculty only assigned ones, students only enrolled ones.
exports.listCourses = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { search, department } = req.query;
  const filter = {};
  const visible = await getVisibleCourseIds(req.user, req.profile);
  if (visible) filter._id = { $in: visible };
  if (department) filter.department = exactRegex(department);
  if (search) filter.$or = [{ courseName: containsRegex(search) }, { courseCode: containsRegex(search) }];

  const [items, total] = await Promise.all([
    Course.find(filter).sort({ courseCode: 1 }).skip(skip).limit(limit), Course.countDocuments(filter),
  ]);
  ApiResponse.send(res, 200, 'Courses fetched', items, buildMeta(page, limit, total));
});

exports.getCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw ApiError.notFound('Course not found');

  const visible = await getVisibleCourseIds(req.user, req.profile);
  if (visible && !visible.some((id) => String(id) === req.params.id)) {
    throw ApiError.forbidden('You do not have access to this course');
  }

  const assignments = await TeachingAssignment.find({ courseId: course._id })
    .populate({ path: 'facultyId', select: 'facultyId designation userId', populate: { path: 'userId', select: 'name email' } })
    .populate('sectionId', 'sectionName sectionCode');
  const data = { course, assignments };
  if (req.user.role === ROLES.ADMIN) data.enrolledStudents = await Enrolment.countDocuments({ courseId: course._id, status: 'active' });
  ApiResponse.send(res, 200, 'Course fetched', data);
});

exports.updateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!course) throw ApiError.notFound('Course not found');
  ApiResponse.send(res, 200, 'Course updated', course);
});

// A course that already has enrolments or attendance cannot be deleted (it would orphan data).
exports.deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw ApiError.notFound('Course not found');
  const [enrolment, attendance] = await Promise.all([
    Enrolment.exists({ courseId: course._id }), Attendance.exists({ courseId: course._id }),
  ]);
  if (enrolment || attendance) throw ApiError.conflict('Course has enrolments or attendance records and cannot be deleted');

  await Promise.all([
    TeachingAssignment.deleteMany({ courseId: course._id }),
    Announcement.deleteMany({ courseId: course._id }),
    course.deleteOne(),
  ]);
  ApiResponse.send(res, 200, 'Course deleted');
});

// Students enrolled in a course. Faculty only see the sections they teach.
exports.courseStudents = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw ApiError.notFound('Course not found');

  const filter = { courseId: course._id, status: 'active' };
  if (req.user.role === ROLES.FACULTY) {
    const sectionIds = (await TeachingAssignment.find({ facultyId: req.profile._id, courseId: course._id }).lean()).map((a) => a.sectionId);
    if (!sectionIds.length) throw ApiError.forbidden('You are not assigned to this course');
    filter.sectionId = { $in: sectionIds };
  }
  if (req.query.sectionId) filter.sectionId = req.query.sectionId;

  const { page, limit, skip } = getPagination(req.query);
  const [items, total] = await Promise.all([
    Enrolment.find(filter)
      .populate({ path: 'studentId', select: 'studentId department academicYear userId', populate: { path: 'userId', select: 'name email' } })
      .populate('sectionId', 'sectionName sectionCode')
      .sort({ enrolledAt: 1 }).skip(skip).limit(limit),
    Enrolment.countDocuments(filter),
  ]);
  ApiResponse.send(res, 200, 'Enrolled students fetched', items, buildMeta(page, limit, total));
});
