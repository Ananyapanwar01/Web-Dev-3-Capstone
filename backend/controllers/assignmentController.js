const { TeachingAssignment, Faculty, Course, Section } = require('../models');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta } = require('../utils/pagination');

const populate = (query) => query
  .populate({ path: 'facultyId', select: 'facultyId userId', populate: { path: 'userId', select: 'name' } })
  .populate('courseId', 'courseName courseCode')
  .populate('sectionId', 'sectionName sectionCode');

// Assign a faculty member to teach a course in a section.
exports.createAssignment = asyncHandler(async (req, res) => {
  const { facultyId, courseId, sectionId } = req.body;
  const [faculty, course, section] = await Promise.all([
    Faculty.exists({ _id: facultyId }), Course.exists({ _id: courseId }), Section.exists({ _id: sectionId }),
  ]);
  if (!faculty) throw ApiError.notFound('Faculty member not found');
  if (!course) throw ApiError.notFound('Course not found');
  if (!section) throw ApiError.notFound('Section not found');

  const assignment = await TeachingAssignment.create({ facultyId, courseId, sectionId }); // duplicate => 409
  ApiResponse.send(res, 201, 'Faculty assigned', await populate(TeachingAssignment.findById(assignment._id)));
});

exports.listAssignments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  ['facultyId', 'courseId', 'sectionId'].forEach((key) => { if (req.query[key]) filter[key] = req.query[key]; });
  const [items, total] = await Promise.all([
    populate(TeachingAssignment.find(filter)).sort({ createdAt: -1 }).skip(skip).limit(limit),
    TeachingAssignment.countDocuments(filter),
  ]);
  ApiResponse.send(res, 200, 'Assignments fetched', items, buildMeta(page, limit, total));
});

exports.deleteAssignment = asyncHandler(async (req, res) => {
  const assignment = await TeachingAssignment.findByIdAndDelete(req.params.id);
  if (!assignment) throw ApiError.notFound('Assignment not found');
  ApiResponse.send(res, 200, 'Assignment removed');
});
