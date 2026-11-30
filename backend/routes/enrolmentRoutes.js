const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/enrolmentController');

router.use(authenticate);

router.get('/my-courses', authorize(ROLES.STUDENT), controller.myCourses); // must be before '/:id'
router.post('/', authorize(ROLES.ADMIN), validate(schemas.createEnrolment), controller.createEnrolment);
router.get('/', authorize(ROLES.ADMIN), validate(schemas.enrolmentListQuery, 'query'), controller.listEnrolments);
router.delete('/:id', authorize(ROLES.ADMIN), validate(schemas.idParam, 'params'), controller.dropEnrolment);

module.exports = router;
