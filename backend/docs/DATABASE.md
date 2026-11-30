# Database Design (MongoDB + Mongoose)

## Collections and relationships

```
User (1) ── (0..1) Student        Student.userId
User (1) ── (0..1) Faculty        Faculty.userId
User (1) ── (n)    RefreshToken   RefreshToken.userId
Section (1) ── (n) Student        Student.sectionId
Faculty + Course + Section  ->  TeachingAssignment   (who teaches what to whom)
Student + Course (+ Section) -> Enrolment
Student + Course + Section + Faculty -> Attendance
User (createdBy) -> Announcement -> optional Course / Section
```

**Design decisions**
- `TeachingAssignment` replaces `Course.facultyIds/sectionIds` and `Section.courseIds/facultyIds` from the brief: storing the same relationship in several places lets them drift apart. One collection answers "is this faculty assigned to this course+section?" with one query.
- URLs and references use the profile `_id`. `studentId` / `facultyId` (e.g. `S2024001`) are human-readable codes only.
- Attendance **percentage is never stored**; it is calculated from the records.
- Passwords: bcrypt hash, `select: false`, removed in `toJSON`.
- "Delete" of users = `isActive:false`; enrolments are `dropped`. History stays intact.

| Collection | Main fields | Indexes |
|---|---|---|
| users | name, email, password(hash), role, isActive | **unique** `email` |
| students | userId, studentId, phone, department, academicYear, sectionId | unique `userId`, unique `studentId`, `{department, sectionId}` |
| faculties | userId, facultyId, phone, department, designation | unique `userId`, unique `facultyId` |
| courses | courseName, courseCode, description, department, credits, academicYear | unique `courseCode`, `{department}` |
| sections | sectionName, sectionCode, department, academicYear | unique `sectionCode` |
| teachingassignments | facultyId, courseId, sectionId | **unique** `{facultyId, courseId, sectionId}`, `{courseId, sectionId}` |
| enrolments | studentId, courseId, sectionId, enrolledAt, status | **unique** `{studentId, courseId}`, `{courseId, status}` |
| attendances | studentId, courseId, sectionId, facultyId, sessionDate, sessionNumber, status, history[] | **unique** `{studentId, courseId, sessionDate, sessionNumber}`, `{courseId, sessionDate:-1}` |
| announcements | title, content, createdBy, targetType, courseId, sectionId | `{targetType, courseId, sectionId, createdAt:-1}` |
| refreshtokens | userId, tokenHash, expiresAt, revokedAt | unique `tokenHash`, `{userId}`, **TTL** on `expiresAt` |

`attendance.history[]` entry: `{ previousStatus, newStatus, changedBy (User), reason, changedAt }` — the audit trail.
Schemas live in `models/*.js`.

## Aggregation pipelines (`services/reportService.js`)
1. **Attendance summary** — `$match` (role scope + filters) → `$group` by course → `$addFields` percentage → `$lookup` course → `$project`.
2. **Low attendance** — `$match` → `$group` by student+course → `$addFields` percentage → `$match` below threshold → `$lookup` student → user → course → `$project` → `$sort` → `$facet` (page + total).
3. **Course enrolments** — `$match` active → `$group` by course → `$lookup` → `$project`.
4. **Section summary** — `Section` → `$lookup` students / assignments / enrolments → `$project` with `$size`, `$setUnion`, `$filter`.

## Seed data (`npm run seed`)
1 admin, 3 faculty (F001–F003), 10 students (S2024001–S2024010), 3 courses (CS101–CS103), 2 sections (CSE-A: students 1–5, CSE-B: 6–10), faculty *i* teaches course *i* in both sections, every student enrolled in all courses, 8 attendance sessions for CS101 and CS102 (students 3 and 8 deliberately below 75%), 3 announcements.
