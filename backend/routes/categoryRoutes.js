const express = require('express');
const router = express.Router();
const {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { uploadSingle } = require('../middleware/uploadMiddleware');

// Public routes (with optional auth for admin previews)
router.get('/', optionalAuth, getCategories);
router.get('/:id', optionalAuth, getCategoryById);

// Admin-only category management
router.post('/', protect, requireAdmin, uploadSingle, createCategory);
router.put('/:id', protect, requireAdmin, uploadSingle, updateCategory);
router.delete('/:id', protect, requireAdmin, deleteCategory);

module.exports = router;
