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
const registry = require('../swagger/swaggerRegistry');

// Public / Guest & Customer Order placement
router.post('/checkout', optionalAuth, checkout);
router.post('/', optionalAuth, checkout);

// Customer order management
router.get('/my-orders', protect, getMyOrders);
router.get('/:id', optionalAuth, getOrderById);
router.put('/:id/cancel', protect, cancelOrder);

// Bespoke job orders (Admin / Staff)
router.post('/custom', protect, createCustomOrder);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('ShippingAddress', {
  type: 'object',
  required: ['fullName', 'phone', 'addressLine1', 'city', 'state', 'pincode'],
  properties: {
    fullName:     { type: 'string', example: 'Priya Sharma' },
    phone:        { type: 'string', example: '9876543210' },
    email:        { type: 'string', format: 'email' },
    addressLine1: { type: 'string', example: '12, MG Road' },
    addressLine2: { type: 'string' },
    city:         { type: 'string', example: 'Mumbai' },
    state:        { type: 'string', example: 'Maharashtra' },
    pincode:      { type: 'string', example: '400001' },
    country:      { type: 'string', default: 'India' }
  }
});

registry.registerSchema('Order', {
  type: 'object',
  properties: {
    _id:            { type: 'string' },
    orderNumber:    { type: 'string', example: 'VGH-ORD-20260922-001' },
    userId:         { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          productId:     { type: 'string' },
          name:          { type: 'string' },
          sku:           { type: 'string' },
          image:         { type: 'string' },
          material:      { type: 'string' },
          weight:        { type: 'number' },
          quantity:      { type: 'integer', minimum: 1 },
          priceSnapshot: { type: 'number' },
          totalPrice:    { type: 'number' }
        }
      }
    },
    shippingAddress: { $ref: '#/components/schemas/ShippingAddress' },
    subtotal:        { type: 'number' },
    tax:             { type: 'number' },
    shippingCharges: { type: 'number' },
    discount:        { type: 'number' },
    totalAmount:     { type: 'number' },
    paymentMethod:   { type: 'string', enum: ['COD', 'CARD', 'UPI', 'STRIPE', 'ONLINE', 'BANK_TRANSFER'] },
    paymentStatus:   { type: 'string', enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] },
    orderStatus:     { type: 'string', enum: ['PLACED', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] },
    notes:           { type: 'string' },
    trackingNumber:  { type: 'string' },
    createdAt:       { type: 'string', format: 'date-time' }
  }
});

registry.registerPath({
  method: 'post', path: '/api/orders/checkout', tag: 'Orders',
  summary: 'Place an order (guest or customer)',
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['items', 'shippingAddress'], properties: { items: { type: 'array', items: { type: 'object', properties: { productId: { type: 'string' }, quantity: { type: 'integer' } } } }, shippingAddress: { $ref: '#/components/schemas/ShippingAddress' }, paymentMethod: { type: 'string', enum: ['COD', 'CARD', 'UPI', 'STRIPE', 'ONLINE', 'BANK_TRANSFER'] }, notes: { type: 'string' } } } } } },
  responses: { 201: { description: 'Order placed', content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' } } } }, 400: { description: 'Validation error' } }
});

registry.registerPath({
  method: 'get', path: '/api/orders/my-orders', tag: 'Orders',
  summary: 'Get current customer\'s orders', security: true,
  responses: { 200: { description: 'Array of orders', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Order' } } } } } }
});

registry.registerPath({
  method: 'get', path: '/api/orders/{id}', tag: 'Orders',
  summary: 'Get order by ID',
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  responses: { 200: { description: 'Order details', content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' } } } }, 404: { description: 'Not found' } }
});

registry.registerPath({
  method: 'put', path: '/api/orders/{id}/cancel', tag: 'Orders',
  summary: 'Cancel an order', security: true,
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  responses: { 200: { description: 'Order cancelled' }, 400: { description: 'Cannot cancel' }, 404: { description: 'Not found' } }
});

registry.registerPath({
  method: 'post', path: '/api/orders/custom', tag: 'Orders',
  summary: 'Create a custom / bespoke order (Admin / Staff)', security: true,
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', description: 'Custom order payload' } } } },
  responses: { 201: { description: 'Custom order created' }, 400: { description: 'Validation error' } }
});

module.exports = router;
