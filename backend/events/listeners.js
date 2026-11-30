const { appEvents, EVENTS } = require('./eventEmitter');
const { emitToRooms } = require('../sockets/socketHandler');

let registered = false;

// Called once from server.js. Turns internal events into Socket.IO messages.
function registerListeners() {
  if (registered) return;
  registered = true;

  // announcement-created -> announcement:new  (sent to the audience room + admins)
  appEvents.on(EVENTS.ANNOUNCEMENT_CREATED, (announcement) => {
    try {
      let room = 'university';
      if (announcement.targetType === 'course') room = `course:${announcement.courseId}`;
      if (announcement.targetType === 'section') room = `section:${announcement.sectionId}`;
      emitToRooms([room, 'role:admin'], 'announcement:new', announcement);
    } catch (err) {
      console.error('announcement-created listener failed:', err.message);
    }
  });

  // attendance-updated -> attendance:updated  (sent ONLY to the affected student)
  appEvents.on(EVENTS.ATTENDANCE_UPDATED, ({ userId, attendance, action }) => {
    try {
      emitToRooms([`user:${userId}`], 'attendance:updated', { action, attendance });
    } catch (err) {
      console.error('attendance-updated listener failed:', err.message);
    }
  });
}

module.exports = { registerListeners };
