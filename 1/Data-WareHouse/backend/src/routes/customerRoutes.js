const express = require('express');
const router = express.Router();
const CustomerController = require('../controllers/CustomerController');
const authenticateUser = require('../middlewares/authMiddleware');

router.get('/', authenticateUser, CustomerController.list);
router.post('/', authenticateUser, CustomerController.add);
router.patch('/:id/toggle-active', authenticateUser, CustomerController.toggleActive);

module.exports = router;
