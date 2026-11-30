const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/reportController');

const { ADMIN, FACULTY, STUDENT } = ROLES;
router.use(authenticate);

router.get('/attendance-summary', authorize(ADMIN, FACULTY, STUDENT), validate(schemas.reportQuery, 'query'), controller.attendanceSummary);
router.get('/low-attendance', authorize(ADMIN, FACULTY), validate(schemas.reportQuery, 'query'), controller.lowAttendance);
router.get('/course-enrolments', authorize(ADMIN, FACULTY), controller.courseEnrolments);
router.get('/section-summary', authorize(ADMIN, FACULTY), controller.sectionSummary);

module.exports = router;
