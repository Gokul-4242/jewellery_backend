const express = require('express');
const router = express.Router();
const { 
  getProducts, 
  getProductById, 
  createProduct, 
  updateStock,
  updateProduct,
  deleteProduct
} = require('../controllers/productController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const registry = require('../swagger/swaggerRegistry');

router.route('/')
  .get(getProducts)
  .post(protect, authorize('admin'), createProduct);

router.route('/:id')
  .get(getProductById)
  .put(protect, authorize('admin'), updateProduct)
  .delete(protect, authorize('admin'), deleteProduct);

router.route('/:id/stock')
  .put(protect, authorize('admin'), updateStock)
  .patch(protect, authorize('admin'), updateStock);

// ── Swagger Registration ────────────────────────────────────────────────────
registry.registerSchema('Product', {
  type: 'object',
  required: ['name', 'sku', 'category', 'material', 'weight', 'makingCharge', 'wastagePercent'],
  properties: {
    _id:            { type: 'string' },
    name:           { type: 'string', example: '22k Gold Ring' },
    sku:            { type: 'string', example: 'VGH-RNG-001' },
    category:       { type: 'string', enum: ['Ring', 'Necklace', 'Pendant', 'Earrings', 'Bracelet', 'Bangle'] },
    material:       { type: 'string', enum: ['22k Gold', '24k Gold', '18k Gold', '925 Silver', 'Platinum', 'Rose Gold', 'gold24k', 'gold22k', 'silver'] },
    weight:         { type: 'number', example: 5.2 },
    makingCharge:   { type: 'number', example: 500 },
    wastagePercent: { type: 'number', example: 3 },
    stoneCost:      { type: 'number', example: 0 },
    images: {
      type: 'array',
      items: { type: 'object', properties: { url: { type: 'string' }, fileId: { type: 'string' } } }
    },
    status:    { type: 'string', enum: ['active', 'draft', 'archived', 'In Stock', 'Low Stock', 'Out of Stock'] },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  }
});

registry.registerPath({
  method: 'get', path: '/api/products', tag: 'Products',
  summary: 'List all products',
  parameters: [
    { name: 'category', in: 'query', schema: { type: 'string' }, description: 'Filter by category' },
    { name: 'material', in: 'query', schema: { type: 'string' }, description: 'Filter by material' }
  ],
  responses: { 200: { description: 'Array of products', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Product' } } } } } }
});

registry.registerPath({
  method: 'post', path: '/api/products', tag: 'Products',
  summary: 'Create a product (Admin)', security: true,
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
  responses: { 201: { description: 'Product created' }, 400: { description: 'Validation error' }, 403: { description: 'Forbidden' } }
});

registry.registerPath({
  method: 'get', path: '/api/products/{id}', tag: 'Products',
  summary: 'Get product by ID',
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  responses: { 200: { description: 'Product details', content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } }, 404: { description: 'Not found' } }
});

registry.registerPath({
  method: 'put', path: '/api/products/{id}', tag: 'Products',
  summary: 'Update a product (Admin)', security: true,
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/Product' } } } },
  responses: { 200: { description: 'Product updated' }, 404: { description: 'Not found' } }
});

registry.registerPath({
  method: 'delete', path: '/api/products/{id}', tag: 'Products',
  summary: 'Delete a product (Admin)', security: true,
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  responses: { 200: { description: 'Product deleted' }, 404: { description: 'Not found' } }
});

registry.registerPath({
  method: 'put', path: '/api/products/{id}/stock', tag: 'Products',
  summary: 'Update product stock (Admin)', security: true,
  parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
  requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string', enum: ['In Stock', 'Low Stock', 'Out of Stock'] } } } } } },
  responses: { 200: { description: 'Stock updated' }, 404: { description: 'Not found' } }
});

module.exports = router;
