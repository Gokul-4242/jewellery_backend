const Joi = require('joi');

// Joi schemas
exports.loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required()
});

exports.rateSchema = Joi.object({
  gold24k: Joi.number().min(0).required(),
  gold22k: Joi.number().min(0).required(),
  silver: Joi.number().min(0).required()
});

const PASSWORD_RULES = [
  { test: (pw) => pw.length >= 8, label: 'at least 8 characters' },
  { test: (pw) => /[A-Z]/.test(pw), label: 'an uppercase letter' },
  { test: (pw) => /[a-z]/.test(pw), label: 'a lowercase letter' },
  { test: (pw) => /\d/.test(pw), label: 'a number' },
  { test: (pw) => /[^A-Za-z0-9\s]/.test(pw), label: 'a special character' }
];

/**
 * Validates password strength and returns a descriptive error message, or null when valid.
 */
exports.validatePasswordStrength = (password) => {
  if (typeof password !== 'string') {
    return 'New password must be a string';
  }
  const missing = PASSWORD_RULES.filter((rule) => !rule.test(password)).map((rule) => rule.label);
  if (missing.length > 0) {
    return `New password must include ${missing.join(', ')}`;
  }
  return null;
};
