const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/userController');

router.use(authenticate);

router.get('/me', controller.getMe);
router.patch('/me', validate(schemas.updateMe), controller.updateMe);

// Everything below is administrator-only.
router.use(authorize(ROLES.ADMIN));
router.post('/', validate(schemas.createAdmin), controller.createUser);
router.get('/', validate(schemas.userListQuery, 'query'), controller.listUsers);
router.get('/:id', validate(schemas.idParam, 'params'), controller.getUser);
router.patch('/:id', validate(schemas.idParam, 'params'), validate(schemas.updateUser), controller.updateUser);
router.delete('/:id', validate(schemas.idParam, 'params'), controller.deleteUser);

module.exports = router;
