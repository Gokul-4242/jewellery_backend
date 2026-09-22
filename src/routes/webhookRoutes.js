const express = require('express');
const router = express.Router();
const { stripeWebhook } = require('../controllers/webhookController');
const registry = require('../swagger/swaggerRegistry');

// Important: Express needs raw buffer for verify stripe signature
router.post('/stripe', express.raw({ type: 'application/json' }), stripeWebhook);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerPath({
  method: 'post', path: '/api/webhooks/stripe', tag: 'Webhooks',
  summary: 'Stripe payment webhook',
  description: 'Receives Stripe webhook events. Requires raw body for signature verification — not callable from Swagger UI.',
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', description: 'Raw Stripe event payload' } } } },
  responses: { 200: { description: 'Webhook processed' }, 400: { description: 'Signature verification failed' } }
});

module.exports = router;
