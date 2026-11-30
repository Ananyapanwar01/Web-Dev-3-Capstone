const { Section, Student, Enrolment, Attendance, TeachingAssignment, Announcement } = require('../models');
const { getVisibleSectionIds } = require('../services/accessService');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta } = require('../utils/pagination');
const { containsRegex, exactRegex } = require('../utils/helpers');

exports.createSection = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 201, 'Section created', await Section.create(req.body));
});

exports.listSections = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { search, department } = req.query;
  const filter = {};
  const visible = await getVisibleSectionIds(req.user, req.profile);
  if (visible) filter._id = { $in: visible };
  if (department) filter.department = exactRegex(department);
  if (search) filter.$or = [{ sectionName: containsRegex(search) }, { sectionCode: containsRegex(search) }];

  const [items, total] = await Promise.all([
    Section.find(filter).sort({ sectionCode: 1 }).skip(skip).limit(limit), Section.countDocuments(filter),
  ]);
  ApiResponse.send(res, 200, 'Sections fetched', items, buildMeta(page, limit, total));
});

exports.getSection = asyncHandler(async (req, res) => {
  const section = await Section.findById(req.params.id);
  if (!section) throw ApiError.notFound('Section not found');

  const visible = await getVisibleSectionIds(req.user, req.profile);
  if (visible && !visible.some((id) => String(id) === req.params.id)) {
    throw ApiError.forbidden('You do not have access to this section');
  }

  const [assignments, studentCount] = await Promise.all([
    TeachingAssignment.find({ sectionId: section._id })
      .populate('courseId', 'courseName courseCode')
      .populate({ path: 'facultyId', select: 'facultyId userId', populate: { path: 'userId', select: 'name' } }),
    Student.countDocuments({ sectionId: section._id }),
  ]);
  ApiResponse.send(res, 200, 'Section fetched', { section, studentCount, assignments });
});

exports.updateSection = asyncHandler(async (req, res) => {
  const section = await Section.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!section) throw ApiError.notFound('Section not found');
  ApiResponse.send(res, 200, 'Section updated', section);
});

exports.deleteSection = asyncHandler(async (req, res) => {
  const section = await Section.findById(req.params.id);
  if (!section) throw ApiError.notFound('Section not found');
  const inUse = await Promise.all([
    Student.exists({ sectionId: section._id }), Enrolment.exists({ sectionId: section._id }),
    Attendance.exists({ sectionId: section._id }), TeachingAssignment.exists({ sectionId: section._id }),
  ]);
  if (inUse.some(Boolean)) throw ApiError.conflict('Section still has students, enrolments, assignments or attendance and cannot be deleted');
  await Announcement.deleteMany({ sectionId: section._id });
  await section.deleteOne();
  ApiResponse.send(res, 200, 'Section deleted');
});
