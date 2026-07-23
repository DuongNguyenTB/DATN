const express = require('express');
const router = express.Router();
const UserController = require('../controllers/UserController');
const authenticateUser = require('../middlewares/authMiddleware');
const { requireRoles } = require('../middlewares/roleMiddleware');

// Chỉ MANAGER được quản lý tài khoản
router.get('/', authenticateUser, requireRoles('MANAGER'), UserController.list);
router.post('/', authenticateUser, requireRoles('MANAGER'), UserController.create);
router.patch('/:id/toggle-active', authenticateUser, requireRoles('MANAGER'), UserController.toggleActive);
router.post('/:id/reset-password', authenticateUser, requireRoles('MANAGER'), UserController.resetPassword);

module.exports = router;
