/* Integration tests. They WIPE and re-seed the database in MONGO_URI_TEST.
   Run with:  RUN_INTEGRATION=true MONGO_URI_TEST=mongodb://127.0.0.1:27017/campus_test npm test
   (On Windows PowerShell set the variables with $env:NAME="value" first.) */
const request = require('supertest');
const mongoose = require('mongoose');

const run = process.env.RUN_INTEGRATION === 'true' ? describe : describe.skip;

run('Campus API (integration)', () => {
  let app; let seed; const tokens = {};
  const login = async (email) => (await request(app).post('/api/auth/login').send({ email, password: 'Password@123' })).body.data.accessToken;
  const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

  beforeAll(async () => {
    process.env.SEED_PASSWORD = 'Password@123';
    app = require('../app');
    const connectDB = require('../config/db');
    await connectDB();
    seed = await require('../seed/seed').seedDatabase({ log: () => {} });
    tokens.admin = await login('admin@campus.test');
    tokens.f1 = await login('faculty1@campus.test');
    tokens.f2 = await login('faculty2@campus.test');
    tokens.s1 = await login('student1@campus.test');
    tokens.s2 = await login('student2@campus.test');
  });
  afterAll(async () => { await mongoose.disconnect(); });

  test('health check is public', async () => {
    expect((await request(app).get('/api/health')).status).toBe(200);
  });

  test('protected route without token -> 401', async () => {
    expect((await request(app).get('/api/users/me')).status).toBe(401);
  });

  test('login never returns the password hash', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'admin@campus.test', password: 'Password@123' });
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/\$2[aby]\$/);
  });

  test('wrong password -> 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'admin@campus.test', password: 'wrong-password1' });
    expect(res.status).toBe(401);
  });

  test('register cannot set a role -> 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Eve', email: 'eve@campus.test', password: 'Password1', role: 'admin', studentId: 'S999', department: 'CS', academicYear: 1 });
    expect(res.status).toBe(400);
  });

  test('faculty cannot create administrator accounts -> 403', async () => {
    const res = await request(app).post('/api/users').set(as('f1')).send({ name: 'Bad Admin', email: 'bad@campus.test', password: 'Password1' });
    expect(res.status).toBe(403);
  });

  test('student cannot list students -> 403', async () => {
    expect((await request(app).get('/api/students').set(as('s1'))).status).toBe(403);
  });

  test('student cannot read another student attendance -> 403', async () => {
    const res = await request(app).get(`/api/attendance/student/${seed.students[1]._id}`).set(as('s1'));
    expect(res.status).toBe(403);
  });

  test('admin creates a student; duplicate email -> 409', async () => {
    const body = { name: 'New Student', email: 'new.student@campus.test', password: 'Password1', studentId: 'S2024999', department: 'Computer Science', academicYear: 2 };
    expect((await request(app).post('/api/students').set(as('admin')).send(body)).status).toBe(201);
    expect((await request(app).post('/api/students').set(as('admin')).send({ ...body, studentId: 'S2024998' })).status).toBe(409);
  });

  test('duplicate enrolment is rejected -> 409', async () => {
    const res = await request(app).post('/api/enrolments').set(as('admin'))
      .send({ studentId: String(seed.students[0]._id), courseId: String(seed.courses[0]._id) });
    expect(res.status).toBe(409);
  });

  test('invalid course reference is rejected -> 404', async () => {
    const res = await request(app).post('/api/enrolments').set(as('admin'))
      .send({ studentId: String(seed.students[0]._id), courseId: '64b7f0c2a1b2c3d4e5f60718' });
    expect(res.status).toBe(404);
  });

  describe('attendance rules', () => {
    const payload = (course, section, students) => ({
      courseId: String(course._id), sectionId: String(section._id), sessionDate: '2025-01-15',
      records: students.map((s) => ({ studentId: String(s._id), status: 'present' })),
    });

    test('faculty cannot mark attendance for an unassigned course -> 403', async () => {
      const res = await request(app).post('/api/attendance').set(as('f1')).send(payload(seed.courses[1], seed.sections[0], [seed.students[0]]));
      expect(res.status).toBe(403);
    });

    test('assigned faculty marks attendance -> 201, duplicate -> 409', async () => {
      const body = payload(seed.courses[0], seed.sections[0], [seed.students[0], seed.students[1]]);
      expect((await request(app).post('/api/attendance').set(as('f1')).send(body)).status).toBe(201);
      expect((await request(app).post('/api/attendance').set(as('f1')).send(body)).status).toBe(409);
    });

    test('student cannot mark attendance -> 403', async () => {
      const res = await request(app).post('/api/attendance').set(as('s1')).send(payload(seed.courses[0], seed.sections[0], [seed.students[0]]));
      expect(res.status).toBe(403);
    });

    test('summary percentage equals attended / total * 100', async () => {
      const res = await request(app).get(`/api/attendance/summary/${seed.students[0]._id}`).set(as('s1'));
      expect(res.status).toBe(200);
      res.body.data.subjects.forEach((s) => {
        expect(s.percentage).toBe(Math.round((s.attended / s.totalRecords) * 10000) / 100);
      });
    });
  });

  test('student cannot publish announcements -> 403', async () => {
    const res = await request(app).post('/api/announcements').set(as('s1')).send({ title: 'Hi', content: 'Hello', targetType: 'university' });
    expect(res.status).toBe(403);
  });

  test('faculty cannot publish university-wide -> 403, but can for own course -> 201', async () => {
    expect((await request(app).post('/api/announcements').set(as('f1')).send({ title: 'All', content: 'Hello', targetType: 'university' })).status).toBe(403);
    const res = await request(app).post('/api/announcements').set(as('f1')).send({ title: 'CS101 note', content: 'Hello', targetType: 'course', courseId: String(seed.courses[0]._id) });
    expect(res.status).toBe(201);
  });

  test('low-attendance report only for admin/faculty', async () => {
    expect((await request(app).get('/api/reports/low-attendance?threshold=75').set(as('admin'))).status).toBe(200);
    expect((await request(app).get('/api/reports/low-attendance').set(as('s1'))).status).toBe(403);
  });
});
