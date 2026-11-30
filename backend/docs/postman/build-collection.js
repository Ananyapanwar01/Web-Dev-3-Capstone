/* Generates campus-api.postman_collection.json   ->   npm run build-postman
   Run the folders IN ORDER (Setup first). Needs the seeded database (npm run seed). */
const fs = require('fs');
const path = require('path');

const status = (code, extra = '') => `pm.test('Status is ${code}', () => pm.response.to.have.status(${code}));\n${extra}`;
const save = (varName, expr) => `const body = pm.response.json();\npm.collectionVariables.set('${varName}', ${expr});`;

function request(name, method, url, { auth, body, test, pre, desc } = {}) {
  const [rawPath, qs] = url.split('?');
  const event = [];
  if (pre) event.push({ listen: 'prerequest', script: { type: 'text/javascript', exec: pre.split('\n') } });
  if (test) event.push({ listen: 'test', script: { type: 'text/javascript', exec: test.split('\n') } });
  return {
    name, event,
    request: {
      method, description: desc,
      header: body ? [{ key: 'Content-Type', value: 'application/json' }] : [],
      auth: auth ? { type: 'bearer', bearer: [{ key: 'token', value: `{{${auth}}}`, type: 'string' }] } : { type: 'noauth' },
      url: {
        raw: `{{baseUrl}}${url}`, host: ['{{baseUrl}}'], path: rawPath.split('/').filter(Boolean),
        query: qs ? qs.split('&').map((p) => ({ key: p.split('=')[0], value: p.split('=')[1] })) : undefined,
      },
      body: body ? { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } } : undefined,
    },
  };
}
const folder = (name, item) => ({ name, item });
const PW = '{{password}}';
const login = (name, email, tokenVar, extra = '') =>
  request(name, 'POST', '/auth/login', { body: { email, password: PW }, test: status(200, `${save(tokenVar, 'body.data.accessToken')}\n${extra}`) });
const FAKE_ID = '000000000000000000000000';

const collection = {
  info: { name: 'University Campus Management API', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:5000/api' },
    { key: 'password', value: 'Password@123' },
  ],
  item: [
    folder('0 - Setup (run first)', [
      login('Login admin', 'admin@campus.test', 'adminToken', `pm.collectionVariables.set('adminRefresh', body.data.refreshToken);`),
      login('Login faculty1 (teaches CS101)', 'faculty1@campus.test', 'f1Token'),
      login('Login faculty2 (teaches CS102)', 'faculty2@campus.test', 'f2Token'),
      login('Login student1', 'student1@campus.test', 's1Token'),
      request('Get course CS101 id', 'GET', '/courses?search=CS101', { auth: 'adminToken', test: status(200, save('cs101Id', 'body.data[0]._id')) }),
      request('Get section CSE-A id', 'GET', '/sections?search=CSE-A', { auth: 'adminToken', test: status(200, save('sectionAId', 'body.data[0]._id')) }),
      request('Get student S2024001 id', 'GET', '/students?search=S2024001', { auth: 'adminToken', test: status(200, save('student1Id', 'body.data[0]._id')) }),
      request('Get student S2024002 id', 'GET', '/students?search=S2024002', { auth: 'adminToken', test: status(200, save('student2Id', 'body.data[0]._id')) }),
      request('Get faculty F001 id', 'GET', '/faculty?search=F001', { auth: 'adminToken', test: status(200, save('faculty1Id', 'body.data[0]._id')) }),
    ]),

    folder('1 - Authentication', [
      request('Login - valid', 'POST', '/auth/login', { body: { email: 'admin@campus.test', password: PW }, test: status(200, `const b = pm.response.json();\npm.test('no password in response', () => pm.expect(JSON.stringify(b)).to.not.include('$2b$'));\npm.test('has tokens', () => pm.expect(b.data.accessToken).to.be.a('string'));`) }),
      request('Login - wrong password', 'POST', '/auth/login', { body: { email: 'admin@campus.test', password: 'WrongPass1' }, test: status(401) }),
      request('Login - missing email (validation)', 'POST', '/auth/login', { body: { password: PW }, test: status(400) }),
      request('Register with a role in the body is rejected', 'POST', '/auth/register', { body: { name: 'Eve', email: 'eve@campus.test', password: 'Password1', role: 'admin', studentId: 'S999', department: 'CS', academicYear: 1 }, test: status(400) }),
      request('GET /users/me without token', 'GET', '/users/me', { test: status(401) }),
      request('GET /users/me with garbage token', 'GET', '/users/me', { auth: 'password', test: status(401) }),
      request('GET /users/me (student1)', 'GET', '/users/me', { auth: 's1Token', test: status(200) }),
      request('PATCH /users/me - role field not allowed', 'PATCH', '/users/me', { auth: 's1Token', body: { role: 'admin' }, test: status(400) }),
    ]),

    folder('2 - Admin: users, students, courses', [
      request('Create student (valid)', 'POST', '/students', {
        auth: 'adminToken',
        pre: `pm.collectionVariables.set('uniq', Date.now().toString().slice(-7));`,
        body: { name: 'Postman Student', email: 'ps{{uniq}}@campus.test', password: 'Password1', studentId: 'P{{uniq}}', department: 'Computer Science', academicYear: 2, sectionId: '{{sectionAId}}' },
        test: status(201, save('newStudentId', 'body.data._id') + `\nconst nb = pm.response.json();\npm.test('password hash not exposed', () => pm.expect(JSON.stringify(nb)).to.not.include('password'));`),
      }),
      request('Create student - duplicate email/studentId', 'POST', '/students', { auth: 'adminToken', body: { name: 'Postman Student', email: 'ps{{uniq}}@campus.test', password: 'Password1', studentId: 'P{{uniq}}', department: 'Computer Science', academicYear: 2 }, test: status(409) }),
      request('Create student - missing fields', 'POST', '/students', { auth: 'adminToken', body: { name: 'X' }, test: status(400) }),
      request('Create student - weak password', 'POST', '/students', { auth: 'adminToken', body: { name: 'Weak Pass', email: 'weak@campus.test', password: 'abc', studentId: 'W1', department: 'CS', academicYear: 1 }, test: status(400) }),
      request('Student cannot list students', 'GET', '/students', { auth: 's1Token', test: status(403) }),
      request('Faculty CANNOT create administrator accounts', 'POST', '/users', { auth: 'f1Token', body: { name: 'Bad Admin', email: 'bad@campus.test', password: 'Password1' }, test: status(403) }),
      request('Admin creates administrator', 'POST', '/users', { auth: 'adminToken', body: { name: 'Second Admin', email: 'admin{{uniq}}@campus.test', password: 'Password1' }, test: status(201) }),
      request('List students (search + pagination)', 'GET', '/students?search=Demo&page=1&limit=5', { auth: 'adminToken', test: status(200, `const b = pm.response.json();\npm.test('pagination meta present', () => { pm.expect(b.meta.limit).to.eql(5); pm.expect(b.meta.total).to.be.above(0); });`) }),
      request('Get student - not found', 'GET', `/students/${FAKE_ID}`, { auth: 'adminToken', test: status(404) }),
      request('Get student - invalid id format', 'GET', '/students/not-an-id', { auth: 'adminToken', test: status(400) }),
      request('Update student', 'PATCH', '/students/{{newStudentId}}', { auth: 'adminToken', body: { phone: '9876543210', academicYear: 3 }, test: status(200) }),
      request('Create course (valid)', 'POST', '/courses', { auth: 'adminToken', body: { courseName: 'Postman Course', courseCode: 'PM{{uniq}}', department: 'Computer Science', credits: 3 }, test: status(201, save('newCourseId', 'body.data._id')) }),
      request('Create course - duplicate code', 'POST', '/courses', { auth: 'adminToken', body: { courseName: 'Postman Course', courseCode: 'PM{{uniq}}', department: 'Computer Science' }, test: status(409) }),
      request('Student cannot create course', 'POST', '/courses', { auth: 's1Token', body: { courseName: 'Hack', courseCode: 'HK1', department: 'CS' }, test: status(403) }),
      request('Assign faculty1 to new course + section A', 'POST', '/assignments', { auth: 'adminToken', body: { facultyId: '{{faculty1Id}}', courseId: '{{newCourseId}}', sectionId: '{{sectionAId}}' }, test: status(201) }),
      request('Assign - duplicate', 'POST', '/assignments', { auth: 'adminToken', body: { facultyId: '{{faculty1Id}}', courseId: '{{newCourseId}}', sectionId: '{{sectionAId}}' }, test: status(409) }),
      request('Assign - invalid course reference', 'POST', '/assignments', { auth: 'adminToken', body: { facultyId: '{{faculty1Id}}', courseId: FAKE_ID, sectionId: '{{sectionAId}}' }, test: status(404) }),
    ]),

    folder('3 - Enrolment', [
      request('Enrol new student in new course', 'POST', '/enrolments', { auth: 'adminToken', body: { studentId: '{{newStudentId}}', courseId: '{{newCourseId}}' }, test: status(201) }),
      request('Duplicate enrolment is rejected', 'POST', '/enrolments', { auth: 'adminToken', body: { studentId: '{{newStudentId}}', courseId: '{{newCourseId}}' }, test: status(409) }),
      request('Enrol - invalid course reference', 'POST', '/enrolments', { auth: 'adminToken', body: { studentId: '{{newStudentId}}', courseId: FAKE_ID }, test: status(404) }),
      request('Student: my enrolled courses', 'GET', '/enrolments/my-courses', { auth: 's1Token', test: status(200, `pm.test('has courses', () => pm.expect(pm.response.json().data.length).to.be.above(0));`) }),
      request('Faculty cannot create enrolments', 'POST', '/enrolments', { auth: 'f1Token', body: { studentId: '{{newStudentId}}', courseId: '{{cs101Id}}' }, test: status(403) }),
      request('Faculty1: students in new course', 'GET', '/courses/{{newCourseId}}/students', { auth: 'f1Token', test: status(200) }),
      request('Faculty2 cannot see students of unassigned course', 'GET', '/courses/{{newCourseId}}/students', { auth: 'f2Token', test: status(403) }),
      request('Course with enrolments cannot be deleted', 'DELETE', '/courses/{{newCourseId}}', { auth: 'adminToken', test: status(409) }),
    ]),

    folder('4 - Attendance', [
      request('Faculty1 marks attendance (assigned course)', 'POST', '/attendance', {
        auth: 'f1Token', body: { courseId: '{{newCourseId}}', sectionId: '{{sectionAId}}', sessionDate: '2025-01-15', records: [{ studentId: '{{newStudentId}}', status: 'present' }] },
        test: status(201, save('attendanceId', 'body.data[0]._id')),
      }),
      request('Duplicate attendance for same session', 'POST', '/attendance', { auth: 'f1Token', body: { courseId: '{{newCourseId}}', sectionId: '{{sectionAId}}', sessionDate: '2025-01-15', records: [{ studentId: '{{newStudentId}}', status: 'present' }] }, test: status(409) }),
      request('Second session same day is allowed (sessionNumber 2)', 'POST', '/attendance', { auth: 'f1Token', body: { courseId: '{{newCourseId}}', sectionId: '{{sectionAId}}', sessionDate: '2025-01-15', sessionNumber: 2, records: [{ studentId: '{{newStudentId}}', status: 'absent' }] }, test: status(201) }),
      request('Faculty2 CANNOT mark attendance for unassigned course', 'POST', '/attendance', { auth: 'f2Token', body: { courseId: '{{newCourseId}}', sectionId: '{{sectionAId}}', sessionDate: '2025-01-16', records: [{ studentId: '{{newStudentId}}', status: 'present' }] }, test: status(403) }),
      request('Mark attendance - invalid course reference', 'POST', '/attendance', { auth: 'f1Token', body: { courseId: FAKE_ID, sectionId: '{{sectionAId}}', sessionDate: '2025-01-16', records: [{ studentId: '{{newStudentId}}', status: 'present' }] }, test: status(404) }),
      request('Mark attendance - future date', 'POST', '/attendance', { auth: 'f1Token', body: { courseId: '{{newCourseId}}', sectionId: '{{sectionAId}}', sessionDate: '2999-01-01', records: [{ studentId: '{{newStudentId}}', status: 'present' }] }, test: status(400) }),
      request('Mark attendance - invalid status (validation)', 'POST', '/attendance', { auth: 'f1Token', body: { courseId: '{{newCourseId}}', sectionId: '{{sectionAId}}', sessionDate: '2025-01-17', records: [{ studentId: '{{newStudentId}}', status: 'late' }] }, test: status(400) }),
      request('Student cannot mark attendance', 'POST', '/attendance', { auth: 's1Token', body: { courseId: '{{cs101Id}}', sectionId: '{{sectionAId}}', sessionDate: '2025-01-17', records: [{ studentId: '{{student1Id}}', status: 'present' }] }, test: status(403) }),
      request('Student1 reads OWN attendance', 'GET', '/attendance/student/{{student1Id}}', { auth: 's1Token', test: status(200) }),
      request("Student1 CANNOT read another student's attendance", 'GET', '/attendance/student/{{student2Id}}', { auth: 's1Token', test: status(403) }),
      request('Student: /attendance only returns own records', 'GET', '/attendance?limit=100', { auth: 's1Token', test: status(200, `const items = pm.response.json().data;\npm.test('every record belongs to student1', () => items.every(r => r.studentId._id === pm.collectionVariables.get('student1Id')));`) }),
      request('Attendance summary - percentage is correct', 'GET', '/attendance/summary/{{student1Id}}', {
        auth: 's1Token',
        test: status(200, `const d = pm.response.json().data;\npm.test('percentage = attended/total*100', () => d.subjects.forEach(s => pm.expect(s.percentage).to.eql(Math.round(s.attended / s.totalRecords * 10000) / 100)));`),
      }),
      request('Faculty1 correction after window expired -> 403', 'PATCH', '/attendance/{{attendanceId}}', { auth: 'f1Token', body: { status: 'absent', reason: 'Marked wrongly' }, test: status(403) }),
      request('Admin corrects attendance (any date) with audit trail', 'PATCH', '/attendance/{{attendanceId}}', { auth: 'adminToken', body: { status: 'absent', reason: 'Marked wrongly' }, test: status(200, `pm.test('history recorded', () => pm.expect(pm.response.json().data.history.length).to.eql(1));`) }),
      request('Attendance by course (faculty1)', 'GET', '/attendance/course/{{newCourseId}}', { auth: 'f1Token', test: status(200) }),
      request('Attendance by course (faculty2 not assigned)', 'GET', '/attendance/course/{{newCourseId}}', { auth: 'f2Token', test: status(403) }),
    ]),

    folder('5 - Announcements', [
      request('Student cannot publish', 'POST', '/announcements', { auth: 's1Token', body: { title: 'Hi', content: 'Hello', targetType: 'university' }, test: status(403) }),
      request('Faculty cannot publish university-wide', 'POST', '/announcements', { auth: 'f1Token', body: { title: 'All staff', content: 'Hello', targetType: 'university' }, test: status(403) }),
      request('Faculty1 publishes for assigned course', 'POST', '/announcements', { auth: 'f1Token', body: { title: 'Quiz Friday', content: 'Chapters 1-3', targetType: 'course', courseId: '{{cs101Id}}' }, test: status(201, save('announcementId', 'body.data._id')) }),
      request('Faculty2 cannot publish for unassigned course', 'POST', '/announcements', { auth: 'f2Token', body: { title: 'Nope', content: 'Nope', targetType: 'course', courseId: '{{cs101Id}}' }, test: status(403) }),
      request('Course announcement missing courseId (validation)', 'POST', '/announcements', { auth: 'f1Token', body: { title: 'Bad', content: 'Bad', targetType: 'course' }, test: status(400) }),
      request('Admin publishes university-wide', 'POST', '/announcements', { auth: 'adminToken', body: { title: 'Holiday', content: 'Campus closed on Monday', targetType: 'university' }, test: status(201) }),
      request('Student lists visible announcements', 'GET', '/announcements', { auth: 's1Token', test: status(200) }),
      request('Faculty2 cannot edit faculty1 announcement', 'PATCH', '/announcements/{{announcementId}}', { auth: 'f2Token', body: { title: 'Hacked' }, test: status(403) }),
      request('Faculty1 edits own announcement', 'PATCH', '/announcements/{{announcementId}}', { auth: 'f1Token', body: { title: 'Quiz moved to Monday' }, test: status(200) }),
    ]),

    folder('6 - Reports (aggregation pipelines)', [
      request('Attendance summary (admin)', 'GET', '/reports/attendance-summary', { auth: 'adminToken', test: status(200) }),
      request('Attendance summary (student - own only)', 'GET', '/reports/attendance-summary', { auth: 's1Token', test: status(200) }),
      request('Low attendance < 75% (admin)', 'GET', '/reports/low-attendance?threshold=75', { auth: 'adminToken', test: status(200, `pm.test('every row below threshold', () => pm.response.json().data.every(r => r.percentage < 75));`) }),
      request('Low attendance - student forbidden', 'GET', '/reports/low-attendance', { auth: 's1Token', test: status(403) }),
      request('Low attendance - invalid threshold', 'GET', '/reports/low-attendance?threshold=500', { auth: 'adminToken', test: status(400) }),
      request('Course enrolment counts', 'GET', '/reports/course-enrolments', { auth: 'adminToken', test: status(200) }),
      request('Section summary (faculty - assigned only)', 'GET', '/reports/section-summary', { auth: 'f1Token', test: status(200) }),
    ]),

    folder('7 - Token lifecycle (run last)', [
      request('Refresh token (rotation)', 'POST', '/auth/refresh', { body: { refreshToken: '{{adminRefresh}}' }, pre: `pm.collectionVariables.set('oldRefresh', pm.collectionVariables.get('adminRefresh'));`, test: status(200, `pm.collectionVariables.set('adminRefresh', pm.response.json().data.refreshToken);`) }),
      request('Re-using the OLD refresh token is rejected', 'POST', '/auth/refresh', { body: { refreshToken: '{{oldRefresh}}' }, test: status(401) }),
      request('Refresh - invalid token', 'POST', '/auth/refresh', { body: { refreshToken: 'abc' }, test: status(401) }),
      request('Logout', 'POST', '/auth/logout', { body: { refreshToken: '{{adminRefresh}}' }, test: status(200) }),
    ]),
  ],
};

const out = path.join(__dirname, 'campus-api.postman_collection.json');
fs.writeFileSync(out, JSON.stringify(collection, null, 2));
console.log(`Wrote ${out} (${collection.item.reduce((n, f) => n + f.item.length, 0)} requests)`);
