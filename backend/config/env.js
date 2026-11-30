// Reads .env once and exports a single config object used everywhere.
require('dotenv').config();

const toNumber = (value, fallback) =>
  value === undefined || value === '' ? fallback : Number(value);

const required = ['MONGO_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}. Copy .env.example to .env`);
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: toNumber(process.env.PORT, 5000),
  mongoUri: process.env.MONGO_URI,
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  bcryptRounds: toNumber(process.env.BCRYPT_SALT_ROUNDS, 10),
  allowRegistration: process.env.ALLOW_REGISTRATION === 'true',
  attendanceThreshold: toNumber(process.env.ATTENDANCE_THRESHOLD, 75),
  correctionWindowDays: toNumber(process.env.CORRECTION_WINDOW_DAYS, 7),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  seedPassword: process.env.SEED_PASSWORD || 'Password@123',
};
