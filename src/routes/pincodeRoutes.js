const express = require('express');
const router = express.Router();
const {
  lookupPincode,
  verifyCityAndPincode,
  lookupCity
} = require('../controllers/pincodeController');
const registry = require('../swagger/swaggerRegistry');

// All pincode routes are public for fast UI auto-completion on both showcasing and billing sites
router.get('/:pincode', lookupPincode);
router.post('/verify', verifyCityAndPincode);
router.get('/city/:cityName', lookupCity);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerPath({
  method: 'get', path: '/api/pincode/{pincode}', tag: 'Pincode',
  summary: 'Lookup city/state by pincode',
  parameters: [{ name: 'pincode', in: 'path', required: true, schema: { type: 'string' }, example: '400001' }],
  responses: { 200: { description: 'City & state details', content: { 'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean' }, city: { type: 'string' }, state: { type: 'string' } } } } } }, 404: { description: 'Pincode not found' } }
});

registry.registerPath({
  method: 'post', path: '/api/pincode/verify', tag: 'Pincode',
  summary: 'Verify a city + pincode combination',
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['city', 'pincode'], properties: { city: { type: 'string', example: 'Mumbai' }, pincode: { type: 'string', example: '400001' } } } } } },
  responses: { 200: { description: 'Verification result', content: { 'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean' }, valid: { type: 'boolean' } } } } } } }
});

registry.registerPath({
  method: 'get', path: '/api/pincode/city/{cityName}', tag: 'Pincode',
  summary: 'Lookup pincodes by city name',
  parameters: [{ name: 'cityName', in: 'path', required: true, schema: { type: 'string' }, example: 'Mumbai' }],
  responses: { 200: { description: 'List of matching pincodes' }, 404: { description: 'City not found' } }
});

module.exports = router;
