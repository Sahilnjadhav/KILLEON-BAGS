const express = require('express');
const router = express.Router();
const {
  getAllContent,
  getContentByKey,
  updateContent,
} = require('../controllers/contentController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { uploadContentMedia } = require('../middleware/uploadMiddleware');

// Public content retrieval
router.get('/', optionalAuth, getAllContent);
router.get('/:key', optionalAuth, getContentByKey);

// Admin-only content editing & publishing
router.put('/:key', protect, requireAdmin, uploadContentMedia, updateContent);
router.post('/:key', protect, requireAdmin, uploadContentMedia, updateContent);

module.exports = router;
