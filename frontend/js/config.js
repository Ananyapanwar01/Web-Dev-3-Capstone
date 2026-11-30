// Leave API_BASE empty when the frontend is served by the backend (default, same origin).
// If you host the frontend elsewhere, set it to e.g. 'http://localhost:5000',
// make CLIENT_ORIGIN in backend/.env match the frontend URL, and load socket.io.js
// from the backend URL in index.html.
window.APP_CONFIG = { API_BASE: '' };
