const express = require('express');
const router = express.Router();
const { signup, login } = require('../controllers/customerAuthController');
const registry = require('../swagger/swaggerRegistry');

router.post('/signup', signup);
router.post('/login', login);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('CustomerSignupRequest', {
  type: 'object',
  required: ['name', 'email', 'password', 'phone'],
  properties: {
    name:     { type: 'string', example: 'Priya Sharma' },
    email:    { type: 'string', format: 'email', example: 'priya@example.com' },
    phone:    { type: 'string', example: '9876543210' },
    password: { type: 'string', example: 'mypassword' }
  }
});

registry.registerPath({
  method: 'post', path: '/api/customer/auth/signup', tag: 'Customer Auth',
  summary: 'Customer sign-up',
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CustomerSignupRequest' } } } },
  responses: { 201: { description: 'Customer created & JWT returned' }, 400: { description: 'Validation error' } }
});

registry.registerPath({
  method: 'post', path: '/api/customer/auth/login', tag: 'Customer Auth',
  summary: 'Customer login',
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
  responses: { 200: { description: 'JWT token returned' }, 401: { description: 'Invalid credentials' } }
});

module.exports = router;
