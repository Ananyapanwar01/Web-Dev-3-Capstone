const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User, RefreshToken } = require('../models');
const ApiError = require('../utils/ApiError');

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

const signAccessToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, config.jwt.accessSecret, { expiresIn: config.jwt.accessExpiresIn });

const signRefreshToken = (user) =>
  jwt.sign({ sub: user.id, jti: crypto.randomUUID() }, config.jwt.refreshSecret, { expiresIn: config.jwt.refreshExpiresIn });

// Creates an access token + a refresh token. Only the HASH of the refresh token is stored.
async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const { exp } = jwt.decode(refreshToken);
  await RefreshToken.create({ userId: user._id, tokenHash: sha256(refreshToken), expiresAt: new Date(exp * 1000) });
  return { accessToken, refreshToken };
}

async function login(email, password) {
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');
  const tokens = await issueTokens(user);
  return { user: user.toJSON(), ...tokens };
}

// Refresh-token ROTATION: each refresh token works once. Using it returns a new pair.
// If an already-used (or unknown) token shows up, someone may have stolen it, so we
// revoke ALL sessions of that user.
async function refresh(token) {
  let payload;
  try {
    payload = jwt.verify(token, config.jwt.refreshSecret);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }
  const stored = await RefreshToken.findOne({ tokenHash: sha256(token) });
  if (!stored || stored.revokedAt) {
    await revokeAll(payload.sub);
    throw ApiError.unauthorized('Refresh token is no longer valid. Please log in again');
  }
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw ApiError.unauthorized('Account not found or deactivated');

  stored.revokedAt = new Date();
  await stored.save();
  return issueTokens(user);
}

// Logout = revoke the refresh token. Safe to call twice.
async function logout(token) {
  await RefreshToken.updateOne({ tokenHash: sha256(token), revokedAt: null }, { revokedAt: new Date() });
}

const revokeAll = (userId) => RefreshToken.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() });

module.exports = { login, refresh, logout, revokeAll, issueTokens };
