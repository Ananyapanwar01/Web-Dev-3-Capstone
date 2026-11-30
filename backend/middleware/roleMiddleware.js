const ApiError = require('../utils/ApiError');

// Usage: router.get('/', authenticate, authorize('admin', 'faculty'), controller)
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!allowedRoles.includes(req.user.role)) {
    return next(ApiError.forbidden(`Role '${req.user.role}' is not allowed to access this resource`));
  }
  next();
};

module.exports = { authorize };
