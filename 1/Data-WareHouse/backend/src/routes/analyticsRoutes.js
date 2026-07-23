const express = require('express');
const router = express.Router();
const AnalyticsController = require('../controllers/AnalyticsController');
const authenticateUser = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/roleMiddleware');

// Chỉ MANAGER được xem dự báo và báo cáo tổng quát
router.get('/forecast/:sku', authenticateUser, authorizeRoles('MANAGER'), AnalyticsController.runDemandForecast);
router.get('/summary', authenticateUser, authorizeRoles('MANAGER'), AnalyticsController.getDashboardSummary);
router.get('/low-stock', authenticateUser, authorizeRoles('MANAGER'), AnalyticsController.getLowStockList);
router.get('/dashboard-charts', authenticateUser, authorizeRoles('MANAGER'), AnalyticsController.getDashboardCharts);

module.exports = router;