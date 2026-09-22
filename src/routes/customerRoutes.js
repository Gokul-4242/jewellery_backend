const express = require('express');
const router = express.Router();
const { getCustomers, createCustomer } = require('../controllers/customerController');
const { protect } = require('../middlewares/authMiddleware');
const registry = require('../swagger/swaggerRegistry');

router.route('/')
  .get(protect, getCustomers)
  .post(protect, createCustomer);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('Customer', {
  type: 'object',
  properties: {
    _id:        { type: 'string' },
    name:       { type: 'string', example: 'Priya Sharma' },
    phone:      { type: 'string', example: '9876543210' },
    email:      { type: 'string', format: 'email', example: 'priya@example.com' },
    role:       { type: 'string', enum: ['admin', 'staff', 'customer'] },
    totalSpend: { type: 'number', example: 125000 },
    createdAt:  { type: 'string', format: 'date-time' }
  }
});

registry.registerPath({
  method: 'get', path: '/api/customers', tag: 'Customers',
  summary: 'List all customers', security: true,
  responses: { 200: { description: 'Array of customers', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Customer' } } } } } }
});

registry.registerPath({
  method: 'post', path: '/api/customers', tag: 'Customers',
  summary: 'Create a customer', security: true,
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['name', 'email'], properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, phone: { type: 'string' } } } } } },
  responses: { 201: { description: 'Customer created' }, 400: { description: 'Validation error' } }
});

module.exports = router;
