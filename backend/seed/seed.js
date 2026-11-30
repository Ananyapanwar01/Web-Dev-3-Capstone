/* Seed script: WIPES the database named in MONGO_URI and fills it with demo data.
   Run:  npm run seed
   Every account uses the password in SEED_PASSWORD (default Password@123). */
const mongoose = require('mongoose');
const config = require('../config/env');
const connectDB = require('../config/db');
const { User, Student, Faculty, Course, Section, TeachingAssignment, Enrolment, Attendance, Announcement } = require('../models');

const DAY = 86400000;
const utcMidnightDaysAgo = (n) => {
  const d = new Date(Date.now() - n * DAY);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

async function seedDatabase({ log = console.log } = {}) {
  await Promise.all(
    [User, Student, Faculty, Course, Section, TeachingAssignment, Enrolment, Attendance, Announcement,
      require('../models/RefreshToken')].map((m) => m.deleteMany({}))
  );
  const password = config.seedPassword;

  // ---- admin ----
  const admin = await User.create({ name: 'Demo Admin', email: 'admin@campus.test', password, role: 'admin' });

  // ---- sections ----
  const [secA, secB] = await Section.create([
    { sectionName: 'Computer Science - Section A', sectionCode: 'CSE-A', department: 'Computer Science', academicYear: 2 },
    { sectionName: 'Computer Science - Section B', sectionCode: 'CSE-B', department: 'Computer Science', academicYear: 2 },
  ]);

  // ---- courses ----
  const courses = await Course.create([
    { courseName: 'Data Structures', courseCode: 'CS101', description: 'Arrays, lists, trees, graphs', department: 'Computer Science', credits: 4, academicYear: 2 },
    { courseName: 'Database Systems', courseCode: 'CS102', description: 'SQL, NoSQL and data modelling', department: 'Computer Science', credits: 3, academicYear: 2 },
    { courseName: 'Web Development', courseCode: 'CS103', description: 'Node.js, Express and MongoDB', department: 'Computer Science', credits: 3, academicYear: 2 },
  ]);

  // ---- faculty (User + Faculty profile) ----
  const facultyDocs = [];
  for (let i = 1; i <= 3; i += 1) {
    const user = await User.create({ name: `Demo Faculty ${i}`, email: `faculty${i}@campus.test`, password, role: 'faculty' });
    facultyDocs.push(await Faculty.create({
      userId: user._id, facultyId: `F00${i}`, department: 'Computer Science',
      designation: ['Professor', 'Associate Professor', 'Assistant Professor'][i - 1], phone: `900000000${i}`,
    }));
  }

  // faculty i teaches course i in BOTH sections
  const sections = [secA, secB];
  for (let i = 0; i < 3; i += 1) {
    for (const section of sections) {
      await TeachingAssignment.create({ facultyId: facultyDocs[i]._id, courseId: courses[i]._id, sectionId: section._id });
    }
  }

  // ---- students 1-5 in section A, 6-10 in section B; all enrolled in all 3 courses ----
  const students = [];
  for (let i = 1; i <= 10; i += 1) {
    const section = i <= 5 ? secA : secB;
    const user = await User.create({ name: `Demo Student ${i}`, email: `student${i}@campus.test`, password, role: 'student' });
    const student = await Student.create({
      userId: user._id, studentId: `S2024${String(i).padStart(3, '0')}`, department: 'Computer Science',
      academicYear: 2, sectionId: section._id, phone: `800000000${i % 10}`,
    });
    students.push(student);
    for (const course of courses) {
      await Enrolment.create({ studentId: student._id, courseId: course._id, sectionId: section._id });
    }
  }

  // ---- attendance: 8 sessions for CS101 and CS102 (students 3 and 8 are deliberately low) ----
  const records = [];
  [0, 1].forEach((courseIndex) => {
    students.forEach((student, idx) => {
      const number = idx + 1;
      for (let session = 1; session <= 8; session += 1) {
        const lowAttender = number === 3 || number === 8;
        const absent = lowAttender ? session % 3 !== 0 : (number + session) % 9 === 0;
        records.push({
          studentId: student._id, courseId: courses[courseIndex]._id,
          sectionId: student.sectionId, facultyId: facultyDocs[courseIndex]._id,
          sessionDate: utcMidnightDaysAgo(9 - session), sessionNumber: 1, status: absent ? 'absent' : 'present',
        });
      }
    });
  });
  await Attendance.insertMany(records);

  // ---- announcements ----
  await Announcement.create([
    { title: 'Welcome to the new semester', content: 'Classes begin Monday. Please check your sections.', createdBy: admin._id, targetType: 'university' },
    { title: 'CS101 quiz on Friday', content: 'Bring your notes. Topics: trees and graphs.', createdBy: (await User.findOne({ email: 'faculty1@campus.test' }))._id, targetType: 'course', courseId: courses[0]._id },
    { title: 'Section B room change', content: 'Section B moves to Room 204 this week.', createdBy: admin._id, targetType: 'section', sectionId: secB._id },
  ]);

  log(`Seeded: 1 admin, 3 faculty, 10 students, 3 courses, 2 sections, ${records.length} attendance records.`);
  return { admin, sections, courses, facultyDocs, students };
}

module.exports = { seedDatabase };

if (require.main === module) {
  (async () => {
    await connectDB();
    await seedDatabase();
    console.log('\nDemo logins (password for all: %s)', config.seedPassword);
    console.log('  admin@campus.test | faculty1..3@campus.test | student1..10@campus.test');
    await mongoose.disconnect();
  })().catch((err) => { console.error('Seeding failed:', err); process.exit(1); });
}
