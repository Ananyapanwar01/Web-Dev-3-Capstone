const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User } = require('../models');
const { ROLES } = require('../constants');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getProfile } = require('../services/accessService');

// Verifies the access token, loads the user from the DB and attaches:
//   req.user    -> User document (role is read from the DB, not trusted from the token)
//   req.profile -> Student / Faculty document (null for admins)
const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized('Authentication token missing');

  let payload;
  try {
    payload = jwt.verify(token, config.jwt.accessSecret);
  } catch (err) {
    throw ApiError.unauthorized(err.name === 'TokenExpiredError' ? 'Access token expired' : 'Invalid access token');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw ApiError.unauthorized('Account not found or deactivated');

  req.user = user;
  req.profile = await getProfile(user);
  if (user.role !== ROLES.ADMIN && !req.profile) throw ApiError.forbidden('Profile record missing for this account');
  next();
});

module.exports = { authenticate };
