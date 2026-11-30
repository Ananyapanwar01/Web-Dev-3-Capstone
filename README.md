# University Campus Management System (Backend + Frontend)

A Node.js / Express / MongoDB REST API for managing students, faculty, courses, sections, enrolments, attendance and announcements, with JWT authentication, role-based access control (admin / faculty / student), MongoDB aggregation reports and real-time notifications (EventEmitter + Socket.IO).

> **Status of this code:** all files pass a syntax check and a module-wiring check (every `require`, export, route handler and validator reference resolves). It was **not executed against a live MongoDB** when it was written, so follow the "Verify your setup" steps below first and fix anything that surprises you. The basic frontend (`frontend/`) was added later and is served by the same Express server.

## Frontend (basic, no build step)
Plain HTML + CSS + JavaScript in `frontend/`, served by the backend at **http://localhost:5000** (same origin, no CORS setup). It uses the REST API with JWT (auto refresh) and Socket.IO for live notifications.

| Role | Pages |
|---|---|
| Everyone | Login, Dashboard, Announcements, Profile (edit details / change password) |
| Admin | Students, Faculty, Courses, Sections, Assignments, Enrolments (create / deactivate / delete), Attendance Records (+ corrections), Reports |
| Faculty | Mark Attendance (whole class), Attendance Records (+ corrections), Post announcements, Reports (low attendance) |
| Student | My Attendance (subject-wise % + records), My courses, Announcements |

```
frontend/
  index.html          page shell
  css/style.css       basic styling
  js/config.js        API base URL (empty = same origin)
  js/api.js           fetch wrapper: JWT header, one-time token refresh, error formatting
  js/app.js           hash router, role-based menu, all pages, Socket.IO toasts
```
Quick start from the project root: `cd backend && npm install && cp .env.example .env && npm run seed && npm run dev`, then open http://localhost:5000 and log in with a demo account below.

## Features
- **Auth:** bcrypt passwords, JWT access token (15 min) + refresh token (7 days, stored hashed, rotated on every refresh, reuse detection), logout revokes the token, login rate limiting.
- **RBAC:** `authenticate` -> `authorize(roles)` middleware, plus ownership checks in services (a faculty member can only touch assigned course+section pairs; a student only their own records).
- **Modules:** users, students, faculty, courses, sections, teaching assignments, enrolments (duplicates blocked), attendance (bulk marking, duplicate protection, corrections with audit trail), announcements (university / course / section targeting).
- **Reports (aggregation):** subject-wise attendance, low-attendance students, course enrolment counts, section summary.
- **Real time:** `announcement-created` / `attendance-updated` events -> authenticated Socket.IO rooms.
- **Quality:** Joi validation (unknown fields rejected), central error handler, pagination + search + filters, Jest tests, 70+ request Postman collection, seed script.

## Prerequisites
- Node.js 18+ (`node -v`)
- MongoDB: **local** (MongoDB Community + Compass) **or** a free **Atlas** cluster
- Postman

## Installation
```bash
cd backend
npm install
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```
Open `.env` and set:

| Variable | Meaning |
|---|---|
| `MONGO_URI` | Local: `mongodb://127.0.0.1:27017/campus_db` — Atlas: `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/campus_db` |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Two different long random strings: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `ALLOW_REGISTRATION` | `true` lets people self-register as **students only** |
| `ATTENDANCE_THRESHOLD` | Default low-attendance limit (75) |
| `CORRECTION_WINDOW_DAYS` | How many days faculty may correct a record (7); admins have no limit |
| `CLIENT_ORIGIN` | Frontend URL for CORS / Socket.IO (default `http://localhost:5000`, the bundled frontend) |
| `SEED_PASSWORD` | Password of all demo accounts |

Never commit `.env` (it is in `.gitignore`).

## Database setup and run
```bash
npm run seed     # WIPES the database in MONGO_URI and loads demo data
npm run dev      # development (auto-restart)   |   npm start  # production
```
Server: `http://localhost:5000` — health check: `GET http://localhost:5000/api/health`

### Demo credentials (password for all: `Password@123`, or your `SEED_PASSWORD`)
| Role | Email |
|---|---|
| Admin | `admin@campus.test` |
| Faculty | `faculty1@campus.test` (CS101), `faculty2@campus.test` (CS102), `faculty3@campus.test` (CS103) |
| Student | `student1@campus.test` ... `student10@campus.test` (1-5 in CSE-A, 6-10 in CSE-B) |

## Verify your setup (in this order)
1. `npm run dev` prints "MongoDB connected" and "Server running".
2. `GET /api/health` returns 200.
3. `npm run seed` ends with "Seeded: 1 admin, 3 faculty, 10 students...".
4. Import `docs/postman/campus-api.postman_collection.json` into Postman and run the folders **in order** (0 - Setup first). Each request has tests; green = the rule works.
5. Optional automated tests:
   ```bash
   npm test                                   # unit tests (no DB needed)
   # integration tests wipe the DB you point them at:
   RUN_INTEGRATION=true MONGO_URI_TEST=mongodb://127.0.0.1:27017/campus_test npm test
   ```
   (PowerShell: `$env:RUN_INTEGRATION="true"; $env:MONGO_URI_TEST="mongodb://127.0.0.1:27017/campus_test"; npm test`)

## Project structure and request flow
```
Request -> app.js (helmet, cors, json, logger)
        -> routes/*.js  -> authenticate -> authorize(roles) -> validate(Joi)
        -> controllers/*.js (thin)  -> services/*.js (business rules)  -> models/*.js -> MongoDB
        -> ApiResponse  (errors -> middleware/errorMiddleware.js)
```
| Folder | Purpose |
|---|---|
| `config/` | `.env` loading, DB connection |
| `models/` | Mongoose schemas + indexes |
| `routes/` | URL -> middleware chain -> controller |
| `controllers/` | Read request, call service, send response |
| `services/` | Business rules: auth, attendance, announcements, reports, access scoping |
| `middleware/` | auth, roles, validation, logger, errors |
| `validators/` | Joi schemas |
| `events/`, `sockets/` | EventEmitter + Socket.IO |
| `../frontend/` | Static frontend served by `app.js` |
| `seed/`, `tests/`, `docs/`, `scripts/` | Demo data, Jest, documentation, socket demo client |

## Documentation
- `docs/API.md` — every endpoint (URL, method, auth, role, body, responses, errors)
- `docs/DATABASE.md` — collections, relationships, indexes, aggregation pipelines
- `docs/SOCKETS.md` — events, payloads, rooms, how to test real time
- `docs/postman/` — Postman collection (`npm run build-postman` regenerates it)

## Design decisions to mention in your viva
1. **TeachingAssignment collection** instead of duplicated arrays on Course and Section (single source of truth for "who may mark attendance").
2. **`sessionNumber` on Attendance** so two classes of one course on the same day are possible; the unique index is `studentId + courseId + sessionDate + sessionNumber`.
3. **No transactions:** user + profile creation uses a manual rollback (transactions need a replica set).
4. **Refresh-token rotation** with reuse detection; only SHA-256 hashes are stored; TTL index removes expired ones.
5. **Soft delete** (deactivate / drop) so attendance history is never orphaned.
6. **Attendance percentage is never trusted from the client** - always computed server-side.
7. **Role never accepted from request bodies** - the validator rejects unknown fields.

## Known limitations
- Socket rooms are computed at connect time (reconnect to pick up new enrolments/assignments).
- The frontend is intentionally minimal (no CSV/PDF export, timetable or automated alert emails; all optional in the brief).
- `insertMany` for a whole class is not atomic: a race between two simultaneous requests for the same session is stopped by the unique index (409), but could leave part of a batch saved.
