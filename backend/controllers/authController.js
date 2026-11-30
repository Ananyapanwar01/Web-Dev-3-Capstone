const config = require('../config/env');
const authService = require('../services/authService');
const userService = require('../services/userService');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

// Self-registration creates STUDENT accounts only, and only when ALLOW_REGISTRATION=true.
// The role is never read from the request body (the validator rejects unknown fields).
exports.register = asyncHandler(async (req, res) => {
  if (!config.allowRegistration) throw ApiError.forbidden('Self-registration is disabled. Ask an administrator for an account');
  const { user, profile } = await userService.createStudent(req.body);
  ApiResponse.send(res, 201, 'Registration successful', { user, profile });
});

exports.login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body.email, req.body.password);
  ApiResponse.send(res, 200, 'Login successful', result);
});

exports.refresh = asyncHandler(async (req, res) => {
  const tokens = await authService.refresh(req.body.refreshToken);
  ApiResponse.send(res, 200, 'Token refreshed', tokens);
});

exports.logout = asyncHandler(async (req, res) => {
  await authService.logout(req.body.refreshToken);
  ApiResponse.send(res, 200, 'Logged out');
});
