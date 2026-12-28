const express = require('express');
const router = express.Router();
const {
  placeOrder,
  getMyOrders,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  requestReturn,
  handlePaymentCallback,
} = require('../controllers/orderController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');

// Customer placing order
router.post('/', optionalAuth, placeOrder);

// Customer viewing their own orders
router.get('/my-orders', protect, getMyOrders);

// Admin viewing all orders
router.get('/', protect, requireAdmin, getAllOrders);

// Single order details
router.get('/:id', optionalAuth, getOrderById);

// Admin updating order status & tracking
router.put('/:id/status', protect, requireAdmin, updateOrderStatus);

// Order cancellation (Customer or Admin)
router.put('/:id/cancel', optionalAuth, cancelOrder);

// Payment gateway callback / verification (idempotent)
router.post('/:id/payment-callback', optionalAuth, handlePaymentCallback);

// Customer initiating return request
router.put('/:id/return', optionalAuth, requestReturn);

module.exports = router;
