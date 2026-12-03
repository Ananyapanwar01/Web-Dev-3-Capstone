const express = require('express');
const User = require('../models/User');
const Job = require('../models/Job');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// @route   GET /api/analytics/overview (Admin TPO Dashboard)
router.get('/overview', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const totalStudents = await User.countDocuments({ role: 'student' });
    const studentsPlaced = await User.countDocuments({ role: 'student', isPlaced: true });
    const activeJobs = await Job.countDocuments({ status: 'Active' });
    const placementRate = totalStudents > 0 ? Number(((studentsPlaced / totalStudents) * 100).toFixed(1)) : 0;

    // Branch-wise placement aggregation
    const branchStats = await User.aggregate([
      { $match: { role: 'student', branch: { $ne: '' } } },
      {
        $group: {
          _id: '$branch',
          total: { $sum: 1 },
          placed: { $sum: { $cond: ['$isPlaced', 1, 0] } },
        },
      },
      {
        $project: {
          _id: 0,
          branch: '$_id',
          total: 1,
          placed: 1,
          rate: {
            $cond: [
              { $gt: ['$total', 0] },
              { $round: [{ $multiply: [{ $divide: ['$placed', '$total'] }, 100] }, 1] },
              0,
            ],
          },
        },
      },
      { $sort: { branch: 1 } },
    ]);

    // Top recruiters by average package & drive count
    const topRecruiters = await Job.aggregate([
      {
        $group: {
          _id: '$company',
          avgCTC: { $avg: '$packageLPA' },
          drivesCount: { $sum: 1 },
        },
      },
      { $project: { _id: 0, company: '$_id', avgCTC: { $round: ['$avgCTC', 1] }, drivesCount: 1 } },
      { $sort: { avgCTC: -1 } },
      { $limit: 5 },
    ]);

    res.json({
      success: true,
      kpis: {
        totalStudents,
        studentsPlaced,
        placementRate,
        activeJobs,
      },
      branchStats,
      topRecruiters,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
