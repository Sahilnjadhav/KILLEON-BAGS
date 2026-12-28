const express = require('express');
const router = express.Router();
const {
  getProducts,
  getProductById,
  getProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { uploadProductImages } = require('../middleware/uploadMiddleware');

// Public routes (with optional auth for admin previews)
router.get('/', optionalAuth, getProducts);
router.get('/slug/:slug', optionalAuth, getProductBySlug);
router.get('/:id', optionalAuth, getProductById);

// Admin-only management routes
router.post('/', protect, requireAdmin, uploadProductImages, createProduct);
router.put('/:id', protect, requireAdmin, uploadProductImages, updateProduct);
router.delete('/:id', protect, requireAdmin, deleteProduct);

module.exports = router;
