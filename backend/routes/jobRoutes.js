const express = require('express');
const Job = require('../models/Job');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// @route   GET /api/jobs (Search, filter & pagination)
router.get('/', protect, async (req, res) => {
  try {
    const { search, roleType, minPackage, status, page = 1, limit = 10 } = req.query;
    const query = {};

    // Students only see Active drives; Recruiters see their own + Active; Admins see all
    if (req.user.role === 'student') {
      query.status = 'Active';
    } else if (status && status !== 'All') {
      query.status = status;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { requiredSkills: { $regex: search, $options: 'i' } },
      ];
    }
    if (roleType && roleType !== 'All') query.roleType = roleType;
    if (minPackage) query.packageLPA = { $gte: Number(minPackage) };

    const skip = (Number(page) - 1) * Number(limit);
    const total = await Job.countDocuments(query);
    const jobs = await Job.find(query)
      .populate('recruiter', 'name companyName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    res.json({
      success: true,
      total,
      page: Number(page),
      pages: Math.max(1, Math.ceil(total / Number(limit))),
      jobs,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   POST /api/jobs (Recruiter & Admin create job drive)
router.post('/', protect, authorizeRoles('recruiter', 'admin'), async (req, res) => {
  try {
    const job = await Job.create({
      ...req.body,
      recruiter: req.user._id,
      status: req.user.role === 'admin' ? 'Active' : 'Pending Approval',
    });
    res.status(201).json({ success: true, job });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// @route   PUT /api/jobs/:id (Recruiter & Admin update job posting details)
router.put('/:id', protect, authorizeRoles('recruiter', 'admin'), async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

    if (req.user.role === 'recruiter' && String(job.recruiter) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized to edit this job drive' });
    }

    const updatedJob = await Job.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    res.json({ success: true, job: updatedJob });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// @route   PATCH /api/jobs/:id/status (Admin approve/flag or Recruiter close drive)
router.patch('/:id/status', protect, authorizeRoles('admin', 'recruiter'), async (req, res) => {
  try {
    const { status } = req.body;
    if (req.user.role === 'recruiter' && status !== 'Closed') {
      return res.status(403).json({
        success: false,
        message: 'Recruiters can only close drives; Admins approve or flag drives',
      });
    }

    const job = await Job.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!job) return res.status(404).json({ success: false, message: 'Job not found' });
    res.json({ success: true, job });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
