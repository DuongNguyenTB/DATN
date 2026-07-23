const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/AuthController');
const authenticateUser = require('../middlewares/authMiddleware');

// Route: POST /api/v1/auth/login
router.post('/login', AuthController.login);
router.post('/change-password', authenticateUser, AuthController.changePassword);

module.exports = router;