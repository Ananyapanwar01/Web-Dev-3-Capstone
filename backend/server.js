const http = require('http');
const mongoose = require('mongoose');
const config = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const { initSocket } = require('./sockets/socketHandler');
const { registerListeners } = require('./events/listeners');

async function start() {
  await connectDB();

  const server = http.createServer(app);
  initSocket(server);      // Socket.IO shares the same HTTP server/port as Express
  registerListeners();     // EventEmitter listeners -> Socket.IO

  server.listen(config.port, () => console.log(`Server running on http://localhost:${config.port} (${config.nodeEnv})`));

  const shutdown = async () => {
    console.log('Shutting down...');
    server.close(async () => { await mongoose.disconnect(); process.exit(0); });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
