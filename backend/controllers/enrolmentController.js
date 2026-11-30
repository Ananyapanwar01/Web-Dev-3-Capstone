const { Enrolment, Student, Course, Section } = require('../models');
const { ENROLMENT_STATUS } = require('../constants');
const enrolmentService = require('../services/enrolmentService');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta } = require('../utils/pagination');

const populate = (query) => query
  .populate({ path: 'studentId', select: 'studentId userId', populate: { path: 'userId', select: 'name' } })
  .populate('courseId', 'courseName courseCode')
  .populate('sectionId', 'sectionName sectionCode');

exports.createEnrolment = asyncHandler(async (req, res) => {
  const { studentId, courseId } = req.body;

  const student = await Student.findById(studentId).populate('userId', 'isActive');
  if (!student) throw ApiError.notFound('Student not found');
  if (!student.userId.isActive) throw ApiError.badRequest('Cannot enrol a deactivated student');
  if (!(await Course.exists({ _id: courseId }))) throw ApiError.notFound('Course not found');

  const sectionId = req.body.sectionId || student.sectionId; // default: the student's own section
  if (!sectionId) throw ApiError.badRequest('sectionId is required because the student has no section');
  if (!(await Section.exists({ _id: sectionId }))) throw ApiError.notFound('Section not found');

  const existing = await Enrolment.findOne({ studentId, courseId });
  if (existing) {
    if (existing.status === ENROLMENT_STATUS.ACTIVE) throw ApiError.conflict('Student is already enrolled in this course');
    // previously dropped -> re-activate instead of creating a duplicate
    Object.assign(existing, { status: ENROLMENT_STATUS.ACTIVE, sectionId, enrolledAt: new Date() });
    await existing.save();
    return ApiResponse.send(res, 200, 'Enrolment re-activated', await populate(Enrolment.findById(existing._id)));
  }

  const enrolment = await Enrolment.create({ studentId, courseId, sectionId }); // unique index also guards races
  return ApiResponse.send(res, 201, 'Student enrolled', await populate(Enrolment.findById(enrolment._id)));
});

exports.listEnrolments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  ['studentId', 'courseId', 'sectionId', 'status'].forEach((key) => { if (req.query[key]) filter[key] = req.query[key]; });
  const [items, total] = await Promise.all([
    populate(Enrolment.find(filter)).sort({ enrolledAt: -1 }).skip(skip).limit(limit), Enrolment.countDocuments(filter),
  ]);
  ApiResponse.send(res, 200, 'Enrolments fetched', items, buildMeta(page, limit, total));
});

// Student: my enrolled courses (with faculty information).
exports.myCourses = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 200, 'Enrolled courses fetched', await enrolmentService.getStudentCourses(req.profile._id));
});

// "Delete" = drop. The row stays so attendance history remains meaningful.
exports.dropEnrolment = asyncHandler(async (req, res) => {
  const enrolment = await Enrolment.findById(req.params.id);
  if (!enrolment) throw ApiError.notFound('Enrolment not found');
  enrolment.status = ENROLMENT_STATUS.DROPPED;
  await enrolment.save();
  ApiResponse.send(res, 200, 'Enrolment dropped (attendance history is kept)');
});
