const express = require('express');
const router = express.Router();
const { getCurrentRates, updateRates } = require('../controllers/rateController');
const registry = require('../swagger/swaggerRegistry');

router.route('/')
  .get(getCurrentRates)
  .post(updateRates);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('Rate', {
  type: 'object',
  required: ['gold24k', 'gold22k', 'silver'],
  properties: {
    gold24k:   { type: 'number', example: 7250 },
    gold22k:   { type: 'number', example: 6650 },
    silver:    { type: 'number', example: 92 },
    updatedAt: { type: 'string', format: 'date-time' }
  }
});

registry.registerPath({
  method: 'get', path: '/api/rates', tag: 'Rates',
  summary: 'Get current gold & silver rates',
  responses: { 200: { description: 'Current rates', content: { 'application/json': { schema: { $ref: '#/components/schemas/Rate' } } } } }
});

registry.registerPath({
  method: 'post', path: '/api/rates', tag: 'Rates',
  summary: 'Update rates',
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Rate' } } } },
  responses: { 200: { description: 'Rates updated' }, 400: { description: 'Validation error' } }
});

module.exports = router;
