const reportService = require('../services/reportService');
const { ROLES } = require('../constants');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

exports.attendanceSummary = asyncHandler(async (req, res) => {
  const query = { ...req.query };
  if (req.user.role === ROLES.STUDENT) {
    if (query.studentId && query.studentId !== String(req.profile._id)) throw ApiError.forbidden('You can only view your own attendance');
    query.studentId = String(req.profile._id);
  }
  ApiResponse.send(res, 200, 'Attendance summary fetched', await reportService.attendanceSummary(req.user, req.profile, query));
});

exports.lowAttendance = asyncHandler(async (req, res) => {
  const { items, meta, threshold } = await reportService.lowAttendance(req.user, req.profile, req.query);
  res.status(200).json({ success: true, message: 'Low-attendance report fetched', data: items, meta: { ...meta, threshold } });
});

exports.courseEnrolments = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 200, 'Course enrolment report fetched', await reportService.courseEnrolments(req.user, req.profile));
});

exports.sectionSummary = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 200, 'Section summary fetched', await reportService.sectionSummary(req.user, req.profile));
});
