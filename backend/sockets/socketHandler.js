const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { User } = require('../models');
const { getProfile, computeSocketRooms } = require('../services/accessService');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: config.clientOrigin } });

  // 1) Authenticate during the handshake. Client connects with: io(url, { auth: { token: accessToken } })
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || (socket.handshake.headers.authorization || '').replace('Bearer ', '');
      if (!token) return next(new Error('Authentication token missing'));
      const payload = jwt.verify(token, config.jwt.accessSecret);
      const user = await User.findById(payload.sub);
      if (!user || !user.isActive) return next(new Error('Account not found or deactivated'));
      const profile = await getProfile(user);
      socket.data.user = { id: user.id, name: user.name, role: user.role };
      // 2) Rooms are decided by the SERVER from DB relationships. Clients cannot join rooms themselves.
      socket.data.rooms = await computeSocketRooms(user, profile);
      return next();
    } catch (err) {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(socket.data.rooms);
    socket.emit('connected', { user: socket.data.user, rooms: socket.data.rooms });
  });

  return io;
}

// Send an event to one or more rooms (a socket in several of them receives it once).
function emitToRooms(rooms, event, payload) {
  if (!io) return; // Socket.IO not started (e.g. during tests)
  io.to(rooms).emit(event, payload);
}

module.exports = { initSocket, emitToRooms };
