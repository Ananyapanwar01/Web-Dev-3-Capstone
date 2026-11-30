const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const config = require('../config/env');
const { validate } = require('../middleware/validationMiddleware');
const schemas = require('../validators/schemas');
const controller = require('../controllers/authController');

// Slows down password guessing: 20 login attempts per 15 minutes per IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false,
  skip: () => config.nodeEnv === 'test',
  message: { success: false, message: 'Too many login attempts. Try again later' },
});

router.post('/register', validate(schemas.register), controller.register);
router.post('/login', loginLimiter, validate(schemas.login), controller.login);
router.post('/refresh', validate(schemas.refreshToken), controller.refresh);
router.post('/logout', validate(schemas.refreshToken), controller.logout);

module.exports = router;
