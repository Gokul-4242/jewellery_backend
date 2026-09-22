const express = require('express');
const router = express.Router();
const {
  checkout,
  getMyOrders,
  getOrderById,
  cancelOrder
} = require('../controllers/orderController');
const { createCustomOrder } = require('../controllers/orderManagementController');
const { protect, optionalAuth } = require('../middlewares/authMiddleware');

// Public / Guest & Customer Order placement
router.post('/checkout', optionalAuth, checkout);
router.post('/', optionalAuth, checkout);

// Customer order management
router.get('/my-orders', protect, getMyOrders);
router.get('/:id', optionalAuth, getOrderById);
router.put('/:id/cancel', protect, cancelOrder);

// Bespoke job orders (Admin / Staff)
router.post('/custom', protect, createCustomOrder);

module.exports = router;
