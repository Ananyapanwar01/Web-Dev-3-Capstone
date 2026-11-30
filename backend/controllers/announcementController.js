const announcementService = require('../services/announcementService');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 201, 'Announcement published', await announcementService.create(req.user, req.profile, req.body));
});

exports.list = asyncHandler(async (req, res) => {
  const { items, meta } = await announcementService.list(req.user, req.profile, req.query);
  ApiResponse.send(res, 200, 'Announcements fetched', items, meta);
});

exports.getOne = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 200, 'Announcement fetched', await announcementService.getById(req.user, req.profile, req.params.id));
});

exports.update = asyncHandler(async (req, res) => {
  ApiResponse.send(res, 200, 'Announcement updated', await announcementService.update(req.user, req.params.id, req.body));
});

exports.remove = asyncHandler(async (req, res) => {
  await announcementService.remove(req.user, req.params.id);
  ApiResponse.send(res, 200, 'Announcement deleted');
});
