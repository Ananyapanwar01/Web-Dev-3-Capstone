const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  rollNumber: user.rollNumber,
  branch: user.branch,
  cgpa: user.cgpa,
  activeBacklogs: user.activeBacklogs,
  graduationYear: user.graduationYear,
  skills: user.skills,
  resumeUrl: user.resumeUrl,
  isPlaced: user.isPlaced,
  companyName: user.companyName,
  isVerifiedCompany: user.isVerifiedCompany,
});

// @route   POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      rollNumber,
      branch,
      cgpa,
      activeBacklogs,
      graduationYear,
      skills,
      resumeUrl,
      companyName,
    } = req.body;

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    const user = await User.create({
      name,
      email,
      password,
      role: role || 'student',
      rollNumber,
      branch,
      cgpa: Number(cgpa) || 0,
      activeBacklogs: Number(activeBacklogs) || 0,
      graduationYear: Number(graduationYear) || 2027,
      skills: Array.isArray(skills) ? skills : typeof skills === 'string' ? skills.split(',').map((s) => s.trim()).filter(Boolean) : [],
      resumeUrl,
      companyName,
    });

    res.status(201).json({
      success: true,
      token: generateToken(user._id, user.role),
      user: sanitizeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    res.json({
      success: true,
      token: generateToken(user._id, user.role),
      user: sanitizeUser(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// @route   GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  res.json({ success: true, user: sanitizeUser(req.user) });
});

// @route   PUT /api/auth/profile (Update student profile / resume link)
router.put('/profile', protect, async (req, res) => {
  try {
    const updates = ['name', 'branch', 'cgpa', 'activeBacklogs', 'graduationYear', 'skills', 'resumeUrl', 'companyName'];
    updates.forEach((field) => {
      if (req.body[field] !== undefined) {
        req.user[field] = req.body[field];
      }
    });
    await req.user.save();
    res.json({ success: true, user: sanitizeUser(req.user) });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// @route   GET /api/auth/users (Admin audit student & recruiter profiles)
router.get('/users', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, users });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
