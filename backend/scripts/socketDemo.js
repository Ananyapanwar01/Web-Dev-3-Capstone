/* Tiny Socket.IO client to watch real-time events from a terminal.
   1) Log in with Postman and copy the accessToken
   2) node scripts/socketDemo.js <accessToken>
   3) Publish an announcement / mark attendance and watch events appear here. */
const { io } = require('socket.io-client');

const token = process.argv[2];
const url = process.env.SOCKET_URL || 'http://localhost:5000';
if (!token) { console.error('Usage: node scripts/socketDemo.js <accessToken>'); process.exit(1); }

const socket = io(url, { auth: { token } });
socket.on('connect', () => console.log('socket connected', socket.id));
socket.on('connect_error', (err) => { console.error('connect_error:', err.message); process.exit(1); });
socket.on('connected', (info) => console.log('joined rooms:', info));
socket.on('announcement:new', (data) => console.log('announcement:new ->', JSON.stringify(data, null, 2)));
socket.on('attendance:updated', (data) => console.log('attendance:updated ->', JSON.stringify(data, null, 2)));
