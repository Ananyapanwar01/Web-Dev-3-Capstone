const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/attendanceController');

const { ADMIN, FACULTY, STUDENT } = ROLES;
router.use(authenticate);

router.post('/', authorize(FACULTY), validate(schemas.markAttendance), controller.mark);
router.get('/', authorize(ADMIN, FACULTY, STUDENT), validate(schemas.attendanceQuery, 'query'), controller.list);
router.get('/student/:studentId', authorize(ADMIN, FACULTY, STUDENT), validate(schemas.studentIdParam, 'params'), validate(schemas.attendanceQuery, 'query'), controller.byStudent);
router.get('/course/:courseId', authorize(ADMIN, FACULTY), validate(schemas.courseIdParam, 'params'), validate(schemas.attendanceQuery, 'query'), controller.byCourse);
router.get('/summary/:studentId', authorize(ADMIN, FACULTY, STUDENT), validate(schemas.studentIdParam, 'params'), controller.summary);
router.patch('/:id', authorize(ADMIN, FACULTY), validate(schemas.idParam, 'params'), validate(schemas.updateAttendance), controller.update);

module.exports = router;
