const express = require('express');
const router = express.Router();
const { submitEnquiry, getEnquiries, replyEnquiry } = require('../controllers/enquiryController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const registry = require('../swagger/swaggerRegistry');

// Public: submit enquiry
router.post('/', submitEnquiry);

// Admin-only: list all enquiries
router.get('/', protect, authorize('admin'), getEnquiries);

// Admin-only: reply to a specific enquiry
router.post('/:id/reply', protect, authorize('admin'), replyEnquiry);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('Enquiry', {
  type: 'object',
  required: ['fullName', 'email', 'phone', 'inquiryType', 'message'],
  properties: {
    _id:         { type: 'string' },
    fullName:    { type: 'string', example: 'Priya Sharma' },
    email:       { type: 'string', format: 'email', example: 'priya@example.com' },
    phone:       { type: 'string', example: '9876543210' },
    inquiryType: { type: 'string', example: 'Custom Order' },
    message:     { type: 'string', example: 'I would like a custom necklace design' },
    status:      { type: 'string', enum: ['new', 'read', 'replied'] },
    adminReply:  { type: 'string' },
    repliedAt:   { type: 'string', format: 'date-time' },
    createdAt:   { type: 'string', format: 'date-time' }
  }
});

registry.registerPath({
  method: 'post', path: '/api/enquiry', tag: 'Enquiries',
  summary: 'Submit an enquiry (public)',
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Enquiry' } } } },
  responses: { 201: { description: 'Enquiry submitted' }, 400: { description: 'Validation error' } }
});

registry.registerPath({
  method: 'get', path: '/api/enquiry', tag: 'Enquiries',
  summary: 'List all enquiries (Admin)', security: true,
  responses: { 200: { description: 'Array of enquiries', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Enquiry' } } } } } }
});

registry.registerPath({
  method: 'post', path: '/api/enquiry/{id}/reply', tag: 'Enquiries',
  summary: 'Reply to an enquiry (Admin)', security: true,
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['reply'], properties: { reply: { type: 'string', example: 'Thank you for your enquiry. We will get back to you shortly.' } } } } } },
  responses: { 200: { description: 'Reply sent' }, 404: { description: 'Enquiry not found' } }
});

module.exports = router;
