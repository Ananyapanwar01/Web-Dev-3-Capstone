const express = require('express');
const Application = require('../models/Application');
const Job = require('../models/Job');
const User = require('../models/User');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// Automated Eligibility Validation Engine (CGPA, Backlogs, Branch, Graduation Year, Deadline)
function checkEligibility(student, job) {
  const reasons = [];
  if (student.cgpa < job.eligibility.minCgpa) {
    reasons.push(`Minimum CGPA required is ${job.eligibility.minCgpa} (Your CGPA: ${student.cgpa})`);
  }
  if (student.activeBacklogs > job.eligibility.maxBacklogs) {
    reasons.push(`Max allowed active backlogs: ${job.eligibility.maxBacklogs} (Your backlogs: ${student.activeBacklogs})`);
  }
  if (
    job.eligibility.allowedBranches &&
    job.eligibility.allowedBranches.length > 0 &&
    !job.eligibility.allowedBranches.includes(student.branch)
  ) {
    reasons.push(`Branch ${student.branch} is not eligible (Allowed: ${job.eligibility.allowedBranches.join(', ')})`);
  }
  if (
    job.eligibility.graduationYear &&
    student.graduationYear &&
    Number(student.graduationYear) !== Number(job.eligibility.graduationYear)
  ) {
    reasons.push(`Graduation batch ${job.eligibility.graduationYear} required (Your batch: ${student.graduationYear})`);
  }
  if (new Date(job.deadline) < new Date()) {
    reasons.push('Application deadline has passed');
  }
  return { eligible: reasons.length === 0, reasons };
}

// @route   POST /api/applications/apply/:jobId (Student one-click apply)
router.post('/apply/:jobId', protect, authorizeRoles('student'), async (req, res) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job || job.status !== 'Active') {
      return res.status(404).json({ success: false, message: 'Job drive is not active or does not exist' });
    }

    const { eligible, reasons } = checkEligibility(req.user, job);
    if (!eligible) {
      return res.status(403).json({
        success: false,
        message: 'Eligibility criteria not met',
        reasons,
      });
    }

    // Calculate ATS skill match score
    const studentSkills = (req.user.skills || []).map((s) => s.toLowerCase());
    const reqSkills = (job.requiredSkills || []).map((s) => s.toLowerCase());
    const matched = reqSkills.filter((s) => studentSkills.includes(s));
    const atsMatchScore = reqSkills.length > 0 ? Math.round((matched.length / reqSkills.length) * 100) : 85;

    const application = await Application.create({
      job: job._id,
      student: req.user._id,
      resumeUrl: req.body.resumeUrl || req.user.resumeUrl || 'https://drive.google.com/sample-resume.pdf',
      atsMatchScore,
    });

    const populated = await application.populate('job', 'title company packageLPA roleType deadline location');
    res.status(201).json({ success: true, application: populated });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'You have already applied to this drive' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   GET /api/applications/my (Student's own applications)
router.get('/my', protect, authorizeRoles('student'), async (req, res) => {
  try {
    const applications = await Application.find({ student: req.user._id })
      .populate('job', 'title company packageLPA roleType deadline location')
      .sort({ createdAt: -1 });
    res.json({ success: true, applications });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   GET /api/applications/all (Recruiter / Admin view all candidate applications)
router.get('/all', protect, authorizeRoles('recruiter', 'admin'), async (req, res) => {
  try {
    const applications = await Application.find()
      .populate('student', 'name email rollNumber branch cgpa activeBacklogs graduationYear skills resumeUrl')
      .populate('job', 'title company packageLPA roleType')
      .sort({ createdAt: -1 });
    res.json({ success: true, applications });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   GET /api/applications/job/:jobId (Recruiter / Admin view applicants for a specific drive)
router.get('/job/:jobId', protect, authorizeRoles('recruiter', 'admin'), async (req, res) => {
  try {
    const applications = await Application.find({ job: req.params.jobId })
      .populate('student', 'name email rollNumber branch cgpa activeBacklogs graduationYear skills resumeUrl')
      .sort({ atsMatchScore: -1 });
    res.json({ success: true, applications });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   PATCH /api/applications/:id/stage (Update hiring pipeline stage)
router.patch('/:id/stage', protect, authorizeRoles('recruiter', 'admin'), async (req, res) => {
  try {
    const { status, interviewDate, remarks } = req.body;
    const application = await Application.findByIdAndUpdate(
      req.params.id,
      { status, interviewDate, remarks },
      { new: true }
    )
      .populate('student', 'name email rollNumber branch cgpa activeBacklogs graduationYear skills resumeUrl')
      .populate('job', 'title company packageLPA roleType');

    if (!application) return res.status(404).json({ success: false, message: 'Application not found' });

    if (status === 'Selected') {
      await User.findByIdAndUpdate(application.student._id, { isPlaced: true });
    }

    res.json({ success: true, application });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
