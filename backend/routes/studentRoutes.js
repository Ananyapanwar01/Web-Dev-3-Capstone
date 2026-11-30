const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/studentController');

const { ADMIN, STUDENT } = ROLES;
router.use(authenticate);

router.post('/', authorize(ADMIN), validate(schemas.createStudent), controller.createStudent);
router.get('/', authorize(ADMIN), validate(schemas.studentListQuery, 'query'), controller.listStudents);
router.get('/:id', authorize(ADMIN, STUDENT), validate(schemas.idParam, 'params'), controller.getStudent);
router.get('/:id/courses', authorize(ADMIN, STUDENT), validate(schemas.idParam, 'params'), controller.getStudentCourses);
router.patch('/:id', authorize(ADMIN), validate(schemas.idParam, 'params'), validate(schemas.updateStudent), controller.updateStudent);
router.delete('/:id', authorize(ADMIN), validate(schemas.idParam, 'params'), controller.deleteStudent);

module.exports = router;
