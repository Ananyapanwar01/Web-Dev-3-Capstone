const config = require('../config/env');
const ApiError = require('../utils/ApiError');

const notFound = (req, res, next) => next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));

// Central error handler: every error in the app ends up here and becomes a safe JSON response.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = 500;
  let message = 'Internal server error';
  let errors;

  if (err instanceof ApiError) {
    status = err.statusCode; message = err.message; errors = err.errors;
  } else if (err.name === 'ValidationError') { // Mongoose schema validation
    status = 400; message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'CastError') { // e.g. invalid ObjectId
    status = 400; message = `Invalid value for '${err.path}'`;
  } else if (err.code === 11000) { // duplicate key (unique index)
    status = 409; message = `Duplicate value for: ${Object.keys(err.keyPattern || {}).join(', ') || 'unique field'}`;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401; message = 'Invalid or expired token';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; message = 'Malformed JSON in request body';
  } else if (['MongoNetworkError', 'MongooseServerSelectionError'].includes(err.name)) {
    status = 503; message = 'Database unavailable';
  }

  // Details of unexpected errors go to the server log only - never to the client.
  if (status === 500 && config.nodeEnv !== 'test') console.error(err);

  res.status(status).json({ success: false, message, ...(errors && { errors }) });
};

module.exports = { notFound, errorHandler };
