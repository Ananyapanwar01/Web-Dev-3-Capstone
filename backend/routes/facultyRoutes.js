const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/facultyController');

const { ADMIN, FACULTY } = ROLES;
router.use(authenticate);

router.get('/my-courses', authorize(FACULTY), controller.myCourses); // must be before '/:id'
router.post('/', authorize(ADMIN), validate(schemas.createFaculty), controller.createFaculty);
router.get('/', authorize(ADMIN), validate(schemas.facultyListQuery, 'query'), controller.listFaculty);
router.get('/:id', authorize(ADMIN, FACULTY), validate(schemas.idParam, 'params'), controller.getFaculty);
router.patch('/:id', authorize(ADMIN), validate(schemas.idParam, 'params'), validate(schemas.updateFaculty), controller.updateFaculty);
router.delete('/:id', authorize(ADMIN), validate(schemas.idParam, 'params'), controller.deleteFaculty);

module.exports = router;
