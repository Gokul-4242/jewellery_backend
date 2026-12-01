const jwt = require('jsonwebtoken');
const User = require('../models/User');
const logger = require('../utils/logger');

const extractBearerToken = (req) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization.split(' ')[1];
  }
  return null;
};

exports.protect = async (req, res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
    }

    if (typeof user.changedPasswordAfter === 'function' && user.changedPasswordAfter(decoded.iat)) {
      return res.status(401).json({ success: false, message: 'Password was recently changed. Please log in again' });
    }

    req.user = user;
    next();
  } catch (err) {
    logger.warn('AuthMiddleware.protect', 'Token verification failed', { message: err.message });
    return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
  }
};

exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Administrator privileges are required'
      });
    }
    next();
  };
};

exports.optionalAuth = async (req, res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (user && !(typeof user.changedPasswordAfter === 'function' && user.changedPasswordAfter(decoded.iat))) {
      req.user = user;
    }
  } catch (err) {
    logger.debug('AuthMiddleware.optionalAuth', 'Optional token invalid, continuing as guest', { message: err.message });
    // Continue without req.user for guest
  }
  next();
};
