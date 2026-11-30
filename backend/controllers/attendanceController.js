const attendanceService = require('../services/attendanceService');
const reportService = require('../services/reportService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

exports.mark = asyncHandler(async (req, res) => {
  const records = await attendanceService.markAttendance(req.profile, req.body);
  ApiResponse.send(res, 201, `Attendance marked for ${records.length} student(s)`, records);
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await attendanceService.listAttendance(req.user, req.profile, req.query);
  ApiResponse.send(res, 200, 'Attendance fetched', items, meta);
});

exports.byStudent = asyncHandler(async (req, res) => {
  const { items, meta } = await attendanceService.listByStudent(req.user, req.profile, req.params.studentId, req.query);
  ApiResponse.send(res, 200, 'Attendance fetched', items, meta);
});

exports.byCourse = asyncHandler(async (req, res) => {
  const { items, meta } = await attendanceService.listByCourse(req.user, req.profile, req.params.courseId, req.query);
  ApiResponse.send(res, 200, 'Attendance fetched', items, meta);
});

exports.summary = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 200, 'Attendance summary fetched', await reportService.studentSummary(req.user, req.profile, req.params.studentId));
});

exports.update = asyncHandler(async (req, res) => {
  const record = await attendanceService.updateAttendance(req.user, req.profile, req.params.id, req.body);
  ApiResponse.send(res, 200, 'Attendance corrected', record);
});
