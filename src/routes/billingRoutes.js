const express = require('express');
const router = express.Router();
const { createInvoice } = require('../controllers/billingController');
const { protect } = require('../middlewares/authMiddleware');
const registry = require('../swagger/swaggerRegistry');

router.route('/invoice')
  .post(protect, createInvoice);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('InvoiceRequest', {
  type: 'object',
  required: ['customerName', 'items'],
  properties: {
    customerName: { type: 'string', example: 'Priya Sharma' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name:          { type: 'string', example: '22k Gold Ring' },
          weight:        { type: 'number', example: 5.2 },
          rateAtTime:    { type: 'number', example: 6650 },
          makingCharge:  { type: 'number', example: 500 },
          wastagePercent:{ type: 'number', example: 3 },
          finalPrice:    { type: 'number', example: 36200 }
        }
      }
    },
    gst:       { type: 'number', example: 3 },
    discount:  { type: 'number', example: 500 }
  }
});

registry.registerPath({
  method: 'post', path: '/api/billing/invoice', tag: 'Billing',
  summary: 'Create a billing invoice', security: true,
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/InvoiceRequest' } } } },
  responses: { 201: { description: 'Invoice created' }, 400: { description: 'Validation error' }, 401: { description: 'Not authorized' } }
});

module.exports = router;
