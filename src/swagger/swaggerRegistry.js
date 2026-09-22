/**
 * SwaggerRegistry — A singleton that collects OpenAPI path and schema
 * registrations from individual route files and assembles them into
 * a complete OpenAPI 3.0 specification.
 */

class SwaggerRegistry {
  constructor() {
    this.paths = {};
    this.schemas = {};
  }

  /**
   * Register an API path operation.
   *
   * @param {Object} opts
   * @param {string} opts.method    - HTTP method (get, post, put, delete, patch)
   * @param {string} opts.path      - Full path, e.g. '/api/auth/login'
   * @param {string} opts.tag       - Swagger tag group
   * @param {string} opts.summary   - Short description
   * @param {string} [opts.description] - Detailed description
   * @param {boolean} [opts.security] - Whether Bearer auth is required
   * @param {Array}  [opts.parameters] - Path / query parameters
   * @param {Object} [opts.requestBody] - OpenAPI requestBody object
   * @param {Object} [opts.responses]   - OpenAPI responses object
   */
  registerPath({ method, path, tag, summary, description, security, parameters, requestBody, responses }) {
    if (!this.paths[path]) {
      this.paths[path] = {};
    }

    const operation = {
      tags: [tag],
      summary,
      ...(description && { description }),
      ...(parameters && { parameters }),
      ...(requestBody && { requestBody }),
      responses: responses || {
        200: { description: 'Successful operation' },
        400: { description: 'Bad request' },
        500: { description: 'Server error' }
      }
    };

    if (security) {
      operation.security = [{ BearerAuth: [] }];
    }

    this.paths[path][method.toLowerCase()] = operation;
  }

  /**
   * Register a reusable component schema.
   *
   * @param {string} name   - Schema name, e.g. 'Product'
   * @param {Object} schema - OpenAPI schema object
   */
  registerSchema(name, schema) {
    this.schemas[name] = schema;
  }

  /**
   * Build the final OpenAPI 3.0 specification object.
   *
   * @returns {Object} Full OpenAPI spec
   */
  buildSpec() {
    // Collect unique tags from registered paths
    const tagSet = new Set();
    for (const pathObj of Object.values(this.paths)) {
      for (const operation of Object.values(pathObj)) {
        if (operation.tags) {
          operation.tags.forEach((t) => tagSet.add(t));
        }
      }
    }

    return {
      openapi: '3.0.3',
      info: {
        title: 'VGH Jewellery Billing API',
        description: 'REST API for the VGH Jewellery billing & e-commerce backend — auth, products, orders, cart, billing, enquiries, and more.',
        version: '1.0.0',
        contact: {
          name: 'VGH Support'
        }
      },
      servers: [
        {
          url: `http://localhost:${process.env.PORT || 5000}`,
          description: 'Development server'
        }
      ],
      tags: [...tagSet].map((t) => ({ name: t })),
      paths: this.paths,
      components: {
        securitySchemes: {
          BearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'Enter your JWT token'
          }
        },
        schemas: this.schemas
      }
    };
  }
}

// Export a singleton instance so every route file shares the same registry.
module.exports = new SwaggerRegistry();
