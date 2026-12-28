const express = require('express');
const router = express.Router();
const { getDashboardMetrics } = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');

// Dedicated Admin dashboard stats endpoint
router.get('/dashboard', protect, requireAdmin, getDashboardMetrics);

module.exports = router;
