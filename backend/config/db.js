const mongoose = require('mongoose');
const config = require('./env');

// Connects to MongoDB. Throws if the connection fails (server.js handles it).
async function connectDB(uri = config.mongoUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

module.exports = connectDB;
