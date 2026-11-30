const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/env');
const logger = require('./middleware/loggerMiddleware');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const routes = require('./routes');

// The Express app only. server.js starts it (this split lets tests import the app without a port).
const app = express();

// Helmet's default CSP is kept (scripts only from this server). We only drop "upgrade-insecure-requests"
// so the frontend also works over plain http://localhost / LAN during development.
app.use(helmet({ contentSecurityPolicy: { useDefaults: true, directives: { 'upgrade-insecure-requests': null } } }));
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '100kb' }));
if (config.nodeEnv !== 'test') app.use(logger);

app.get('/api/health', (req, res) => res.json({ success: true, message: 'API is running', data: { time: new Date().toISOString() } }));
app.use('/api', routes);

// Frontend: plain HTML/CSS/JS in ../frontend, served by this same server (same origin = no CORS setup needed).
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
