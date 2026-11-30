const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/sectionController');

router.use(authenticate);

router.post('/', authorize(ROLES.ADMIN), validate(schemas.createSection), controller.createSection);
router.get('/', validate(schemas.sectionListQuery, 'query'), controller.listSections); // all roles, scoped in controller
router.get('/:id', validate(schemas.idParam, 'params'), controller.getSection);
router.patch('/:id', authorize(ROLES.ADMIN), validate(schemas.idParam, 'params'), validate(schemas.updateSection), controller.updateSection);
router.delete('/:id', authorize(ROLES.ADMIN), validate(schemas.idParam, 'params'), controller.deleteSection);

module.exports = router;
