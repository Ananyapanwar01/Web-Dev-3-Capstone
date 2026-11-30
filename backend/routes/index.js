const router = require('express').Router();

router.use('/auth', require('./authRoutes'));
router.use('/users', require('./userRoutes'));
router.use('/students', require('./studentRoutes'));
router.use('/faculty', require('./facultyRoutes'));
router.use('/courses', require('./courseRoutes'));
router.use('/sections', require('./sectionRoutes'));
router.use('/assignments', require('./assignmentRoutes'));
router.use('/enrolments', require('./enrolmentRoutes'));
router.use('/attendance', require('./attendanceRoutes'));
router.use('/announcements', require('./announcementRoutes'));
router.use('/reports', require('./reportRoutes'));

module.exports = router;
