const express = require('express');
const router = express.Router();
const {
  getStores,
  getStoreById,
  createStore,
  updateStore,
  deleteStore,
} = require('../controllers/storeController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { uploadStoreImages } = require('../middleware/uploadMiddleware');

// Public store locator listing
router.get('/', optionalAuth, getStores);
router.get('/:id', optionalAuth, getStoreById);

// Admin-only store location management
router.post('/', protect, requireAdmin, uploadStoreImages, createStore);
router.put('/:id', protect, requireAdmin, uploadStoreImages, updateStore);
router.delete('/:id', protect, requireAdmin, deleteStore);

module.exports = router;
