const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/announcementController');

const { ADMIN, FACULTY } = ROLES;
router.use(authenticate);

router.post('/', authorize(ADMIN, FACULTY), validate(schemas.createAnnouncement), controller.create);
router.get('/', validate(schemas.announcementQuery, 'query'), controller.list); // all roles, filtered by visibility
router.get('/:id', validate(schemas.idParam, 'params'), controller.getOne);
router.patch('/:id', authorize(ADMIN, FACULTY), validate(schemas.idParam, 'params'), validate(schemas.updateAnnouncement), controller.update);
router.delete('/:id', authorize(ADMIN, FACULTY), validate(schemas.idParam, 'params'), controller.remove);

module.exports = router;
