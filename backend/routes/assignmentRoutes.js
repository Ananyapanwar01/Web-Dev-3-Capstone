const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validationMiddleware');
const { ROLES } = require('../constants');
const schemas = require('../validators/schemas');
const controller = require('../controllers/assignmentController');

router.use(authenticate, authorize(ROLES.ADMIN));

router.post('/', validate(schemas.createAssignment), controller.createAssignment);
router.get('/', validate(schemas.assignmentListQuery, 'query'), controller.listAssignments);
router.delete('/:id', validate(schemas.idParam, 'params'), controller.deleteAssignment);

module.exports = router;
