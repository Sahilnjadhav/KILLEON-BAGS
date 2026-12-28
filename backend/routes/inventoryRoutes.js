const express = require('express');
const router = express.Router();
const {
  getInventory,
  getLowStockAlerts,
  updateStock,
  getInventoryLogs,
} = require('../controllers/inventoryController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');

// All inventory endpoints require Admin credentials
router.use(protect, requireAdmin);

router.get('/', getInventory);
router.get('/low-stock', getLowStockAlerts);
router.get('/logs', getInventoryLogs);
router.put('/:variantId', updateStock);

module.exports = router;
