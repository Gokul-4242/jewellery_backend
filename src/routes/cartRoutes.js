const express = require('express');
const router = express.Router();
const {
  getCart,
  addToCart,
  updateCart,
  removeFromCart,
  clearCart,
  mergeCart
} = require('../controllers/cartController');
const { optionalAuth, protect } = require('../middlewares/authMiddleware');

// Guest & Customer flexible cart endpoints
router.get('/', optionalAuth, getCart);
router.post('/add', optionalAuth, addToCart);
router.put('/update', optionalAuth, updateCart);
router.delete('/clear', optionalAuth, clearCart);
router.post('/clear', optionalAuth, clearCart);
router.delete('/:id', optionalAuth, removeFromCart);

// Merge guest cart to user cart upon login
router.post('/merge', protect, mergeCart);

module.exports = router;
