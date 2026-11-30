const EventEmitter = require('events');

// One shared emitter for the whole app.
// WHY: services only say "something happened" (emit). They do not know about Socket.IO.
// Listeners (events/listeners.js) decide what to do about it. This keeps business logic
// and notification delivery separate, and new listeners (email, logging) can be added
// without touching the services.
class AppEmitter extends EventEmitter {}
const appEvents = new AppEmitter();

const EVENTS = Object.freeze({
  ANNOUNCEMENT_CREATED: 'announcement-created',
  ATTENDANCE_UPDATED: 'attendance-updated',
});

module.exports = { appEvents, EVENTS };
