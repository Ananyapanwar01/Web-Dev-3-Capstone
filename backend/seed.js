require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Job = require('./models/Job');
const Application = require('./models/Application');

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/campushire');
    console.log('Connected to MongoDB for seeding...');

    await Application.deleteMany({});
    await Job.deleteMany({});
    await User.deleteMany({});

    const users = await User.create([
      {
        name: 'Dr. R. K. Sharma (TPO Admin)',
        email: 'admin@campushire.edu',
        password: 'Password@123',
        role: 'admin',
      },
      {
        name: 'Ananya Panwar',
        email: 'ananya.cse@campushire.edu',
        password: 'Password@123',
        role: 'student',
        rollNumber: '2501010141',
        branch: 'CSE',
        cgpa: 8.6,
        activeBacklogs: 0,
        graduationYear: 2027,
        skills: ['React', 'Node.js', 'MongoDB', 'Express', 'Python'],
        resumeUrl: 'https://drive.google.com/ananya-panwar-resume.pdf',
        isPlaced: false,
      },
      {
        name: 'Rohan Verma',
        email: 'rohan.ece@campushire.edu',
        password: 'Password@123',
        role: 'student',
        rollNumber: '2501010188',
        branch: 'ECE',
        cgpa: 7.4,
        activeBacklogs: 0,
        graduationYear: 2027,
        skills: ['C++', 'Embedded Systems', 'Python'],
        resumeUrl: 'https://drive.google.com/rohan-verma-resume.pdf',
        isPlaced: true,
      },
      {
        name: 'Meera Nair',
        email: 'meera.mech@campushire.edu',
        password: 'Password@123',
        role: 'student',
        rollNumber: '2501010205',
        branch: 'MECH',
        cgpa: 6.8,
        activeBacklogs: 1,
        graduationYear: 2027,
        skills: ['AutoCAD', 'SolidWorks', 'MATLAB'],
        resumeUrl: 'https://drive.google.com/meera-nair-resume.pdf',
        isPlaced: false,
      },
      {
        name: 'Priya Kapoor (Google HR)',
        email: 'hr@google.com',
        password: 'Password@123',
        role: 'recruiter',
        companyName: 'Google India',
        designation: 'University Talent Partner',
        isVerifiedCompany: true,
      },
    ]);

    const recruiter = users[4];
    const student = users[1];

    const jobs = await Job.create([
      {
        title: 'Software Engineer — University Grad',
        company: 'Google India',
        recruiter: recruiter._id,
        roleType: 'Full-Time',
        packageLPA: 32.0,
        location: 'Bengaluru / Hyderabad',
        description: 'Build scalable distributed systems and full-stack web applications.',
        requiredSkills: ['React', 'Node.js', 'Python', 'Data Structures'],
        eligibility: {
          minCgpa: 8.0,
          maxBacklogs: 0,
          allowedBranches: ['CSE', 'IT', 'ECE'],
          graduationYear: 2027,
        },
        deadline: new Date('2026-12-20'),
        status: 'Active',
      },
      {
        title: 'Full-Stack MERN Developer Intern',
        company: 'Microsoft',
        recruiter: recruiter._id,
        roleType: 'Internship',
        packageLPA: 18.0,
        location: 'Noida / Hybrid',
        description: '6-month summer internship building cloud productivity tools.',
        requiredSkills: ['React', 'MongoDB', 'Express', 'TypeScript'],
        eligibility: {
          minCgpa: 7.5,
          maxBacklogs: 0,
          allowedBranches: ['CSE', 'IT'],
          graduationYear: 2027,
        },
        deadline: new Date('2026-12-25'),
        status: 'Active',
      },
      {
        title: 'Graduate Engineer Trainee',
        company: 'TCS Digital',
        recruiter: recruiter._id,
        roleType: 'Full-Time',
        packageLPA: 7.5,
        location: 'Gurugram / Pune',
        description: 'Enterprise digital transformation and cloud engineering role.',
        requiredSkills: ['Java', 'Python', 'SQL'],
        eligibility: {
          minCgpa: 6.5,
          maxBacklogs: 1,
          allowedBranches: ['CSE', 'IT', 'ECE', 'EEE', 'MECH'],
          graduationYear: 2027,
        },
        deadline: new Date('2026-12-30'),
        status: 'Pending Approval',
      },
    ]);

    await Application.create({
      job: jobs[0]._id,
      student: student._id,
      resumeUrl: student.resumeUrl,
      atsMatchScore: 75,
      status: 'Shortlisted',
    });

    console.log('Seed data inserted successfully!');
    console.log('Demo Logins (Password: Password@123):');
    console.log('  Admin:     admin@campushire.edu');
    console.log('  Student:   ananya.cse@campushire.edu');
    console.log('  Recruiter: hr@google.com');
    process.exit(0);
  } catch (err) {
    console.error('Seeding error:', err);
    process.exit(1);
  }
}

seedDatabase();
