# REST API Documentation

Base URL: `http://localhost:5000/api` &nbsp;|&nbsp; Auth header: `Authorization: Bearer <accessToken>`

## Response format

```jsonc
// success
{ "success": true, "message": "Students fetched", "data": [ ... ], "meta": { "page": 1, "limit": 10, "total": 10, "totalPages": 1 } }
// error
{ "success": false, "message": "Validation failed", "errors": [ { "field": "email", "message": "'email' is required" } ] }
```

## Common errors (every protected endpoint)

| Status | When |
|---|---|
| 400 | Validation failed, malformed JSON, invalid ObjectId, business-rule violation |
| 401 | Missing / invalid / expired access token, deactivated account |
| 403 | Authenticated but role/ownership not allowed |
| 404 | Resource (or referenced resource) not found |
| 409 | Duplicate (unique index) or conflicting state |
| 503 | Database unavailable |
| 500 | Unexpected error (details only in server log) |

List endpoints accept `?page=1&limit=10` (limit max 100) and return `meta`.

Roles: **A** = admin, **F** = faculty, **S** = student. Auth column: 🔓 public, 🔒 token required.

---

## Authentication — `/auth`

| Method | URL | Auth / Role | Body | Success |
|---|---|---|---|---|
| POST | `/auth/register` | 🔓 (only if `ALLOW_REGISTRATION=true`) | `name, email, password, studentId, department, academicYear, [phone, sectionId]` | 201 `{user, profile}` |
| POST | `/auth/login` | 🔓 | `{ "email", "password" }` | 200 `{user, accessToken, refreshToken}` |
| POST | `/auth/refresh` | 🔓 | `{ "refreshToken" }` | 200 `{accessToken, refreshToken}` (old token revoked) |
| POST | `/auth/logout` | 🔓 | `{ "refreshToken" }` | 200 |

Errors: register → 400 (a `role` field is rejected), 403 (registration disabled), 409 (duplicate email/studentId). login → 400, 401 (bad credentials), 403 (deactivated), 429 (too many attempts). refresh → 401 (invalid, expired, or already-used token — reuse revokes all sessions of that user).

Sample login response:
```json
{ "success": true, "message": "Login successful",
  "data": { "user": { "_id": "...", "name": "Demo Admin", "email": "admin@campus.test", "role": "admin", "isActive": true },
            "accessToken": "eyJhbGciOi...", "refreshToken": "eyJhbGciOi..." } }
```

## Users — `/users`

| Method | URL | Role | Body / params | Notes |
|---|---|---|---|---|
| GET | `/users/me` | A F S | – | `{user, profile}` |
| PATCH | `/users/me` | A F S | `name`, `phone` (F/S), `password` + `currentPassword` | Password change revokes all refresh tokens |
| POST | `/users` | A | `name, email, password` | Creates an **admin** account |
| GET | `/users` | A | `?search&role&isActive` | Paginated |
| GET | `/users/:id` | A | – | |
| PATCH | `/users/:id` | A | `name, email, password, isActive` (≥1) | Role cannot be changed |
| DELETE | `/users/:id` | A | – | Deactivates (cannot deactivate yourself) |

## Students — `/students` (profile `_id` is used in URLs, not the `S2024001` code)

| Method | URL | Role | Body / query |
|---|---|---|---|
| POST | `/students` | A | `name, email, password, studentId, department, academicYear, [phone, sectionId]` → 201 |
| GET | `/students` | A | `?search` (name or studentId) `&department&sectionId&academicYear&isActive&page&limit` |
| GET | `/students/:id` | A, S (own only) | – |
| PATCH | `/students/:id` | A | any of `name, email, password, isActive, studentId, phone, department, academicYear, sectionId` |
| DELETE | `/students/:id` | A | Deactivates the account |
| GET | `/students/:id/courses` | A, S (own only) | Active courses + teaching faculty |

Errors: 403 (student asking for another student), 404 (student/section), 409 (duplicate email or studentId).

## Faculty — `/faculty`

| Method | URL | Role | Body / query |
|---|---|---|---|
| POST | `/faculty` | A | `name, email, password, facultyId, department, designation, [phone]` → 201 |
| GET | `/faculty` | A | `?search&department&page&limit` |
| GET | `/faculty/my-courses` | F | Assigned course + section + enrolled count |
| GET | `/faculty/:id` | A, F (own only) | Faculty + assignments |
| PATCH | `/faculty/:id` | A | any of `name, email, password, isActive, facultyId, phone, department, designation` |
| DELETE | `/faculty/:id` | A | Deactivates the account |

## Teaching assignments — `/assignments` (A only)

| Method | URL | Body / query |
|---|---|---|
| POST | `/assignments` | `{ facultyId, courseId, sectionId }` → 201; 404 invalid reference; 409 duplicate |
| GET | `/assignments` | `?facultyId&courseId&sectionId&page&limit` |
| DELETE | `/assignments/:id` | – |

## Courses — `/courses`

| Method | URL | Role | Body / query |
|---|---|---|---|
| POST | `/courses` | A | `courseName, courseCode, department, [description, credits, academicYear]` → 201 |
| GET | `/courses` | A (all), F (assigned), S (enrolled) | `?search&department&page&limit` |
| GET | `/courses/:id` | same scoping | Course + assigned faculty/sections |
| GET | `/courses/:id/students` | A, F (assigned sections only) | `?sectionId&page&limit` |
| PATCH | `/courses/:id` | A | any course field |
| DELETE | `/courses/:id` | A | 409 if it has enrolments/attendance |

## Sections — `/sections`

| Method | URL | Role | Body / query |
|---|---|---|---|
| POST | `/sections` | A | `sectionName, sectionCode, department, academicYear` → 201 |
| GET | `/sections` | A (all), F (assigned), S (own) | `?search&department&page&limit` |
| GET | `/sections/:id` | same scoping | Section + student count + assignments |
| PATCH | `/sections/:id` | A | any section field |
| DELETE | `/sections/:id` | A | 409 if it still has students/enrolments/assignments/attendance |

## Enrolments — `/enrolments`

| Method | URL | Role | Body / query |
|---|---|---|---|
| POST | `/enrolments` | A | `{ studentId, courseId, [sectionId] }` (section defaults to the student's). 201; 200 if a dropped enrolment is re-activated; **409 if already enrolled**; 404 invalid reference |
| GET | `/enrolments` | A | `?studentId&courseId&sectionId&status&page&limit` |
| GET | `/enrolments/my-courses` | S | Enrolled courses with faculty info |
| DELETE | `/enrolments/:id` | A | Marks the enrolment `dropped` (history kept) |

## Attendance — `/attendance`

| Method | URL | Role | Body / query |
|---|---|---|---|
| POST | `/attendance` | F | See below |
| GET | `/attendance` | A (all), F (assigned course+section), S (own) | `?courseId&sectionId&studentId&status&from&to&page&limit` |
| GET | `/attendance/student/:studentId` | A, F (their courses only), S (own only) | same filters |
| GET | `/attendance/course/:courseId` | A, F (assigned) | same filters |
| GET | `/attendance/summary/:studentId` | A, F, S (own only) | Subject-wise totals + overall |
| PATCH | `/attendance/:id` | A (any time), F (assigned, within `CORRECTION_WINDOW_DAYS`) | `{ "status": "present\|absent", "reason": "..." }` |

Mark attendance (one request marks a whole class):
```json
POST /api/attendance
{ "courseId": "<id>", "sectionId": "<id>", "sessionDate": "2025-01-15", "sessionNumber": 1,
  "records": [ { "studentId": "<id>", "status": "present" }, { "studentId": "<id>", "status": "absent" } ] }
```
`sessionNumber` is optional (default 1). Errors: 400 (future date, duplicate studentId in list, student not actively enrolled in that course+section), 403 (not your course/section), 404 (course/section not found), **409 (attendance already marked for that session)**. The whole request is validated before anything is saved.

Summary response:
```json
{ "success": true, "data": {
  "threshold": 75,
  "subjects": [ { "courseId": "...", "courseCode": "CS101", "courseName": "Data Structures",
                  "totalClasses": 8, "totalRecords": 8, "attended": 7, "absent": 1,
                  "percentage": 87.5, "studentCount": 1, "belowThreshold": false } ],
  "overall": { "totalRecords": 16, "attended": 14, "percentage": 87.5 } } }
```
`percentage = attended / totalRecords × 100` (2 decimals) — always computed on the server.

## Announcements — `/announcements`

| Method | URL | Role | Body / query |
|---|---|---|---|
| POST | `/announcements` | A (any target), F (course/section they teach) | `{ title, content, targetType: "university\|course\|section", courseId (course only), sectionId (section only) }` → 201, and a real-time event |
| GET | `/announcements` | all (filtered by visibility) | `?targetType&page&limit` |
| GET | `/announcements/:id` | all (404 if not visible to you) | – |
| PATCH | `/announcements/:id` | A (any), F (own) | `title`, `content` |
| DELETE | `/announcements/:id` | A (any), F (own) | – |

## Reports (aggregation pipelines) — `/reports`

| Method | URL | Role | Query | Returns |
|---|---|---|---|---|
| GET | `/reports/attendance-summary` | A F S (S = own only; F = assigned only) | `studentId, courseId, sectionId, from, to, threshold` | Per-course totals, attended, percentage |
| GET | `/reports/low-attendance` | A F | `threshold (default ATTENDANCE_THRESHOLD), courseId, sectionId, page, limit` | Students below threshold per course (paginated with `$facet`) |
| GET | `/reports/course-enrolments` | A F | – | Active enrolment count per course |
| GET | `/reports/section-summary` | A F | – | Students/courses/faculty/enrolments per section |

## Health
`GET /api/health` → 200 (public).
