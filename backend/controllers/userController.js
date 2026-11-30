const { User } = require('../models');
const authService = require('../services/authService');
const userService = require('../services/userService');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { getPagination, buildMeta } = require('../utils/pagination');
const { containsRegex } = require('../utils/helpers');

exports.getMe = asyncHandler(async (req, res) => {
  let profile = req.profile;
  if (profile && profile.sectionId !== undefined) await profile.populate('sectionId', 'sectionName sectionCode');
  ApiResponse.send(res, 200, 'Profile fetched', { user: req.user, profile });
});

// Permitted self-updates: name, phone, password (needs currentPassword). Nothing else.
exports.updateMe = asyncHandler(async (req, res) => {
  const { name, phone, password, currentPassword } = req.body;
  if (phone !== undefined && !req.profile) throw ApiError.badRequest('Administrator accounts have no phone field');

  const user = await User.findById(req.user._id).select('+password');
  if (name) user.name = name;
  if (password) {
    if (!(await user.comparePassword(currentPassword))) throw ApiError.unauthorized('Current password is incorrect');
    user.password = password;
  }
  await user.save();
  if (password) await authService.revokeAll(user._id); // force re-login everywhere
  if (phone !== undefined) { req.profile.phone = phone; await req.profile.save(); }

  ApiResponse.send(res, 200, 'Profile updated', { user, profile: req.profile });
});

exports.createUser = asyncHandler(async (req, res) => {
  const user = await userService.createAdmin(req.body); // role is always 'admin' here
  ApiResponse.send(res, 201, 'Administrator account created', user);
});

exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { search, role, isActive } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive;
  if (search) filter.$or = [{ name: containsRegex(search) }, { email: containsRegex(search) }];

  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit), User.countDocuments(filter),
  ]);
  ApiResponse.send(res, 200, 'Users fetched', items, buildMeta(page, limit, total));
});

exports.getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  ApiResponse.send(res, 200, 'User fetched', user);
});

// Admin can edit name/email/password/isActive. The ROLE cannot be changed (it would orphan the profile).
exports.updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('+password');
  if (!user) throw ApiError.notFound('User not found');
  if (String(user._id) === String(req.user._id) && req.body.isActive === false) {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }
  Object.assign(user, req.body);
  await user.save();
  if (req.body.isActive === false || req.body.password) await authService.revokeAll(user._id);
  ApiResponse.send(res, 200, 'User updated', user);
});

exports.deleteUser = asyncHandler(async (req, res) => {
  if (req.params.id === String(req.user._id)) throw ApiError.badRequest('You cannot deactivate your own account');
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  await userService.deactivateUser(user._id);
  ApiResponse.send(res, 200, 'User deactivated');
});
