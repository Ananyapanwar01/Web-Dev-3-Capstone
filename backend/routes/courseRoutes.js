const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/courseController');

const { ADMIN, FACULTY } = ROLES;
router.use(authenticate);

router.post('/', authorize(ADMIN), validate(schemas.createCourse), controller.createCourse);
router.get('/', validate(schemas.courseListQuery, 'query'), controller.listCourses); // all roles, scoped in controller
router.get('/:id', validate(schemas.idParam, 'params'), controller.getCourse);
router.get('/:id/students', authorize(ADMIN, FACULTY), validate(schemas.idParam, 'params'), validate(schemas.courseStudentsQuery, 'query'), controller.courseStudents);
router.patch('/:id', authorize(ADMIN), validate(schemas.idParam, 'params'), validate(schemas.updateCourse), controller.updateCourse);
router.delete('/:id', authorize(ADMIN), validate(schemas.idParam, 'params'), controller.deleteCourse);

module.exports = router;
