const express = require('express');
const router = express.Router();
const {
  getSubcategories,
  getSubcategoryById,
  createSubcategory,
  updateSubcategory,
  deleteSubcategory,
} = require('../controllers/subcategoryController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { uploadSingle } = require('../middleware/uploadMiddleware');

// Public subcategory routes
router.get('/', optionalAuth, getSubcategories);
router.get('/:id', optionalAuth, getSubcategoryById);

// Admin-only subcategory management
router.post('/', protect, requireAdmin, uploadSingle, createSubcategory);
router.put('/:id', protect, requireAdmin, uploadSingle, updateSubcategory);
router.delete('/:id', protect, requireAdmin, deleteSubcategory);

module.exports = router;
