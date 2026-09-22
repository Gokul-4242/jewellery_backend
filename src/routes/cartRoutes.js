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
const registry = require('../swagger/swaggerRegistry');

// Guest & Customer flexible cart endpoints
router.get('/', optionalAuth, getCart);
router.post('/add', optionalAuth, addToCart);
router.put('/update', optionalAuth, updateCart);
router.delete('/clear', optionalAuth, clearCart);
router.post('/clear', optionalAuth, clearCart);
router.delete('/:id', optionalAuth, removeFromCart);

// Merge guest cart to user cart upon login
router.post('/merge', protect, mergeCart);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('Cart', {
  type: 'object',
  properties: {
    _id:    { type: 'string' },
    userId: { type: 'string' },
    guestId:{ type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          productId: { type: 'string' },
          quantity:  { type: 'integer', minimum: 1, example: 1 }
        }
      }
    },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  }
});

registry.registerPath({
  method: 'get', path: '/api/cart', tag: 'Cart',
  summary: 'Get cart (guest via header or logged-in user)',
  parameters: [{ name: 'x-guest-id', in: 'header', schema: { type: 'string' }, description: 'Guest session ID' }],
  responses: { 200: { description: 'Cart contents', content: { 'application/json': { schema: { $ref: '#/components/schemas/Cart' } } } } }
});

registry.registerPath({
  method: 'post', path: '/api/cart/add', tag: 'Cart',
  summary: 'Add item to cart',
  parameters: [{ name: 'x-guest-id', in: 'header', schema: { type: 'string' }, description: 'Guest session ID' }],
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['productId'], properties: { productId: { type: 'string' }, quantity: { type: 'integer', default: 1 } } } } } },
  responses: { 200: { description: 'Item added' }, 400: { description: 'Validation error' } }
});

registry.registerPath({
  method: 'put', path: '/api/cart/update', tag: 'Cart',
  summary: 'Update item quantity in cart',
  parameters: [{ name: 'x-guest-id', in: 'header', schema: { type: 'string' }, description: 'Guest session ID' }],
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['productId', 'quantity'], properties: { productId: { type: 'string' }, quantity: { type: 'integer', minimum: 1 } } } } } },
  responses: { 200: { description: 'Cart updated' } }
});

registry.registerPath({
  method: 'delete', path: '/api/cart/clear', tag: 'Cart',
  summary: 'Clear the entire cart',
  parameters: [{ name: 'x-guest-id', in: 'header', schema: { type: 'string' }, description: 'Guest session ID' }],
  responses: { 200: { description: 'Cart cleared' } }
});

registry.registerPath({
  method: 'delete', path: '/api/cart/{id}', tag: 'Cart',
  summary: 'Remove a specific item from cart',
  parameters: [
    { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'Product ID to remove' },
    { name: 'x-guest-id', in: 'header', schema: { type: 'string' }, description: 'Guest session ID' }
  ],
  responses: { 200: { description: 'Item removed' }, 404: { description: 'Item not found in cart' } }
});

registry.registerPath({
  method: 'post', path: '/api/cart/merge', tag: 'Cart',
  summary: 'Merge guest cart into logged-in user cart', security: true,
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['guestId'], properties: { guestId: { type: 'string' } } } } } },
  responses: { 200: { description: 'Cart merged' } }
});

module.exports = router;
