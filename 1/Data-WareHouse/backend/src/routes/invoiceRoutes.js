const express = require('express');
const router = express.Router();
const InvoiceController = require('../controllers/InvoiceController');
const authenticateUser = require('../middlewares/authMiddleware');

router.get('/inbound', authenticateUser, InvoiceController.listInbound);
router.get('/outbound', authenticateUser, InvoiceController.listOutbound);
router.get('/:id', authenticateUser, InvoiceController.getDetail);

module.exports = router;
