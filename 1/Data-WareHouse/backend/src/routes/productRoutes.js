const express = require('express');
const router = express.Router();
const ProductController = require('../controllers/ProductController');
const authenticateUser = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/roleMiddleware'); // Import mới

// STAFF, MANAGER đều quét được mã
router.get('/barcode/:barcode', authenticateUser, ProductController.getProductByBarcode);

// Chỉ MANAGER mới được Thêm/Sửa/Xóa
router.post('/', authenticateUser, authorizeRoles('MANAGER'), ProductController.create);
router.put('/:id', authenticateUser, authorizeRoles('MANAGER'), ProductController.update);
router.delete('/:id', authenticateUser, authorizeRoles('MANAGER'), ProductController.delete);

module.exports = router;