const swaggerUi = require('swagger-ui-express');
const registry = require('./swaggerRegistry');

/**
 * Mount Swagger UI on the given Express app.
 * Call this AFTER all route files have been imported / mounted so the
 * registry contains every registered path.
 *
 * @param {import('express').Application} app
 */
function setupSwagger(app) {
  const spec = registry.buildSpec();

  const swaggerOptions = {
    customCss: `
      /* ── Premium Dark Theme ─────────────────────────────────── */
      body { background: #1a1a2e !important; }
      .swagger-ui { background: #1a1a2e; }
      .swagger-ui .topbar { background: #16213e !important; }
      .swagger-ui .topbar .download-url-wrapper .select-label select {
        border-color: #0f3460; color: #e94560;
      }
      .swagger-ui .info .title { color: #e94560 !important; }
      .swagger-ui .info p,
      .swagger-ui .info li { color: #c9d1d9 !important; }
      .swagger-ui .scheme-container { background: #16213e !important; box-shadow: none; }
      .swagger-ui .opblock-tag { color: #c9d1d9 !important; border-bottom-color: #30475e !important; }
      .swagger-ui .opblock-tag:hover { background: rgba(15,52,96,0.3); }
      .swagger-ui .opblock.opblock-get { background: rgba(97,218,251,0.08); border-color: #61dafb; }
      .swagger-ui .opblock.opblock-get .opblock-summary-method { background: #0f3460; }
      .swagger-ui .opblock.opblock-post { background: rgba(0,200,83,0.08); border-color: #00c853; }
      .swagger-ui .opblock.opblock-post .opblock-summary-method { background: #1b5e20; }
      .swagger-ui .opblock.opblock-put { background: rgba(255,171,0,0.08); border-color: #ffab00; }
      .swagger-ui .opblock.opblock-put .opblock-summary-method { background: #e65100; }
      .swagger-ui .opblock.opblock-delete { background: rgba(233,69,96,0.08); border-color: #e94560; }
      .swagger-ui .opblock.opblock-delete .opblock-summary-method { background: #b71c1c; }
      .swagger-ui .opblock-summary-path { color: #c9d1d9 !important; }
      .swagger-ui .opblock-summary-description { color: #8b949e !important; }
      .swagger-ui .opblock-description-wrapper p,
      .swagger-ui .opblock-body pre,
      .swagger-ui table thead tr td,
      .swagger-ui table thead tr th { color: #c9d1d9 !important; }
      .swagger-ui .model-title { color: #e94560 !important; }
      .swagger-ui .model { color: #c9d1d9 !important; }
      .swagger-ui section.models { border-color: #30475e !important; }
      .swagger-ui section.models.is-open h4 { border-bottom-color: #30475e !important; }
      .swagger-ui .model-box { background: #16213e !important; }
      .swagger-ui .prop-type { color: #61dafb !important; }
      .swagger-ui .btn.authorize { color: #00c853; border-color: #00c853; }
      .swagger-ui .btn.authorize svg { fill: #00c853; }
      .swagger-ui .response-col_status { color: #61dafb !important; }
      .swagger-ui .parameter__name { color: #c9d1d9 !important; }
      .swagger-ui .parameter__type { color: #8b949e !important; }
      .swagger-ui input[type=text],
      .swagger-ui textarea { background: #0d1117 !important; color: #c9d1d9 !important; border-color: #30475e !important; }
    `,
    customSiteTitle: 'VGH API Docs',
    customfavIcon: '',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      defaultModelsExpandDepth: 1,
      defaultModelExpandDepth: 2
    }
  };

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec, swaggerOptions));

  console.log(`📄 Swagger docs available at /api-docs`);
}

module.exports = setupSwagger;
