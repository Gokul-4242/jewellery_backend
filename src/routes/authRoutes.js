const express = require('express');
const router = express.Router();
const { login, register, updatePassword, getMe, forgotPassword, resetPassword } = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');
const registry = require('../swagger/swaggerRegistry');

router.post('/login', login);
router.post('/register', register);
router.post('/signup', register); // Alias for signup
router.post('/forgotpassword', forgotPassword);
router.put('/resetpassword/:token', resetPassword);
router.get('/me', protect, getMe);
router.put('/updatepassword', protect, updatePassword);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('LoginRequest', {
  type: 'object',
  required: ['email', 'password'],
  properties: {
    email:    { type: 'string', format: 'email', example: 'admin@vgh.com' },
    password: { type: 'string', example: 'secret123' }
  }
});

registry.registerSchema('RegisterRequest', {
  type: 'object',
  required: ['name', 'email', 'password'],
  properties: {
    name:     { type: 'string', example: 'John Doe' },
    phone:    { type: 'string', example: '9876543210' },
    email:    { type: 'string', format: 'email', example: 'john@example.com' },
    password: { type: 'string', example: 'secret123' },
    role:     { type: 'string', enum: ['admin', 'staff', 'customer'], default: 'customer' }
  }
});

registry.registerSchema('AuthResponse', {
  type: 'object',
  properties: {
    success: { type: 'boolean', example: true },
    token:   { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6...' }
  }
});

registry.registerPath({
  method: 'post', path: '/api/auth/login', tag: 'Auth',
  summary: 'Login with email & password',
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
  responses: { 200: { description: 'JWT token returned', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } } }, 401: { description: 'Invalid credentials' } }
});

registry.registerPath({
  method: 'post', path: '/api/auth/register', tag: 'Auth',
  summary: 'Register a new user',
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } } },
  responses: { 201: { description: 'User created & JWT returned', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } } }, 400: { description: 'Validation error' } }
});

registry.registerPath({
  method: 'get', path: '/api/auth/me', tag: 'Auth',
  summary: 'Get currently logged-in user profile', security: true,
  responses: { 200: { description: 'User profile' }, 401: { description: 'Not authorized' } }
});

registry.registerPath({
  method: 'put', path: '/api/auth/updatepassword', tag: 'Auth',
  summary: 'Update password', security: true,
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['currentPassword', 'newPassword'], properties: { currentPassword: { type: 'string' }, newPassword: { type: 'string' } } } } } },
  responses: {
    200: { description: 'Password updated & new JWT returned', content: { 'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean', example: true }, message: { type: 'string', example: 'Password updated successfully' }, token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6...' } } } } } },
    400: { description: 'Validation error or weak password' },
    401: { description: 'Not authorized or incorrect current password' }
  }
});

registry.registerPath({
  method: 'post', path: '/api/auth/forgotpassword', tag: 'Auth',
  summary: 'Request a password reset email',
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } } } } },
  responses: { 200: { description: 'Reset link sent if account exists' }, 500: { description: 'Email delivery failed' } }
});

registry.registerPath({
  method: 'put', path: '/api/auth/resetpassword/{token}', tag: 'Auth',
  summary: 'Reset password using email token',
  parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }],
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['password'], properties: { password: { type: 'string' } } } } } },
  responses: { 200: { description: 'Password reset successfully' }, 400: { description: 'Invalid/expired token or weak password' } }
});

module.exports = router;
