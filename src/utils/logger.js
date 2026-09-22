/**
 * Lightweight structured logger for the VGH backend.
 * Wraps console methods with timestamps and severity tags
 * so exception context is easy to trace in production logs.
 */

const LOG_LEVELS = { ERROR: 'ERROR', WARN: 'WARN', INFO: 'INFO', DEBUG: 'DEBUG' };

const formatTimestamp = () => new Date().toISOString();

const formatMessage = (level, context, message, meta) => {
  const base = `[${formatTimestamp()}] [${level}] [${context}]`;
  if (meta) {
    return `${base} ${message} | ${JSON.stringify(meta)}`;
  }
  return `${base} ${message}`;
};

const logger = {
  error(context, message, error = null) {
    const meta = error ? { name: error.name, message: error.message, stack: error.stack?.split('\n')[1]?.trim() } : null;
    console.error(formatMessage(LOG_LEVELS.ERROR, context, message, meta));
  },

  warn(context, message, meta = null) {
    console.warn(formatMessage(LOG_LEVELS.WARN, context, message, meta));
  },

  info(context, message, meta = null) {
    console.log(formatMessage(LOG_LEVELS.INFO, context, message, meta));
  },

  debug(context, message, meta = null) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(formatMessage(LOG_LEVELS.DEBUG, context, message, meta));
    }
  }
};

module.exports = logger;
