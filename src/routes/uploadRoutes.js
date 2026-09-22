const express = require('express');
const router = express.Router();
const multer = require('multer');
const { uploadImage } = require('../controllers/uploadController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const registry = require('../swagger/swaggerRegistry');

// Use Memory Storage so we don't save the image on our server disk.
// We intercept it in RAM and pass the Buffer straight to ImageKit.
const storage = multer.memoryStorage();
const upload = multer({ storage, limits: { fileSize: 5000000 } }); // Limit to 5MB

// Expecting form-data with a key named "images" (up to 5 max)
// Restricted to Admins only
router.post('/', protect, authorize('admin'), upload.array('images', 5), uploadImage);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerPath({
  method: 'post', path: '/api/upload', tag: 'Upload',
  summary: 'Upload images (Admin, max 5, 5 MB each)', security: true,
  requestBody: {
    required: true,
    content: {
      'multipart/form-data': {
        schema: {
          type: 'object',
          properties: {
            images: {
              type: 'array',
              items: { type: 'string', format: 'binary' },
              maxItems: 5
            }
          }
        }
      }
    }
  },
  responses: {
    200: { description: 'Images uploaded successfully', content: { 'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean' }, urls: { type: 'array', items: { type: 'object', properties: { url: { type: 'string' }, fileId: { type: 'string' } } } } } } } } },
    400: { description: 'No files or too large' },
    403: { description: 'Forbidden' }
  }
});

module.exports = router;
