const express = require('express');
const router = express.Router();
const { createTransaction, getTransactions, updateTransaction } = require('../controllers/transactionController');
const registry = require('../swagger/swaggerRegistry');

router.route('/')
  .post(createTransaction)
  .get(getTransactions);

router.route('/:id')
  .put(updateTransaction);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('Transaction', {
  type: 'object',
  required: ['invoiceNo', 'customerName', 'items', 'totalAmount'],
  properties: {
    _id:           { type: 'string' },
    invoiceNo:     { type: 'string', example: 'INV-20260922-001' },
    customerName:  { type: 'string', example: 'Priya Sharma' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          productId:      { type: 'string' },
          name:           { type: 'string', example: '22k Gold Ring' },
          weight:         { type: 'number', example: 5.2 },
          rateAtTime:     { type: 'number', example: 6650 },
          makingCharge:   { type: 'number', example: 500 },
          wastagePercent: { type: 'number', example: 3 },
          finalPrice:     { type: 'number', example: 36200 }
        }
      }
    },
    gst:            { type: 'number', example: 3 },
    discount:       { type: 'number', example: 500 },
    exchangeAmount: { type: 'number', example: 0 },
    totalAmount:    { type: 'number', example: 36800 },
    status:         { type: 'string', enum: ['Pending', 'In Production', 'Quality Check', 'Completed', 'Cancelled'] },
    paymentStatus:  { type: 'string', enum: ['Paid', 'Pending', 'Failed'] },
    deadline:       { type: 'string', format: 'date-time' },
    createdAt:      { type: 'string', format: 'date-time' }
  }
});

registry.registerPath({
  method: 'get', path: '/api/transactions', tag: 'Transactions',
  summary: 'List all transactions',
  responses: { 200: { description: 'Array of transactions', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Transaction' } } } } } }
});

registry.registerPath({
  method: 'post', path: '/api/transactions', tag: 'Transactions',
  summary: 'Create a transaction',
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Transaction' } } } },
  responses: { 201: { description: 'Transaction created' }, 400: { description: 'Validation error' } }
});

registry.registerPath({
  method: 'put', path: '/api/transactions/{id}', tag: 'Transactions',
  summary: 'Update a transaction',
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Transaction' } } } },
  responses: { 200: { description: 'Transaction updated' }, 404: { description: 'Not found' } }
});

module.exports = router;
