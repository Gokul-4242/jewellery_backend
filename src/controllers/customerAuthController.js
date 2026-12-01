const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const logger = require('../utils/logger');

const generateToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

const escapeRegex = (text) => text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');

// @desc    Register a new customer
// @route   POST /api/customer/auth/signup
// @access  Public
exports.signup = async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !phone || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, phone and password' });
    }

    const trimmedPhone = phone.trim();
    const customerEmail = (email && email.trim()) ? email.trim().toLowerCase() : `${trimmedPhone}@customer.vgh.com`;

    // Check if user already exists by email or phone
    const existingUser = await User.findOne({ 
      $or: [
        { email: new RegExp(`^${escapeRegex(customerEmail)}$`, 'i') }, 
        { phone: trimmedPhone }
      ] 
    });

    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User with this email or phone already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: name.trim(),
      email: customerEmail,
      phone: trimmedPhone,
      password: hashedPassword,
      role: 'customer'
    });

    res.status(201).json({
      success: true,
      token: generateToken(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (error) {
    logger.error('CustomerAuth.signup', 'Customer registration failed', error);
    next(error);
  }
};

// @desc    Login customer (Email or Phone)
// @route   POST /api/customer/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { identifier, email, phone, password } = req.body;
    const loginId = (identifier || email || phone || '').trim();

    if (!loginId || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email/phone and password' });
    }

    const safeRegex = new RegExp(`^${escapeRegex(loginId)}$`, 'i');
    const emailPrefixRegex = new RegExp(`^${escapeRegex(loginId)}@`, 'i');

    const searchConditions = [
      { email: safeRegex },
      { phone: loginId },
      { name: safeRegex }
    ];

    if (!loginId.includes('@')) {
      searchConditions.push({ email: emailPrefixRegex });
    }

    // Find user by email, prefix before @, phone, or name
    const user = await User.findOne({ $or: searchConditions }).select('+password');

    if (!user || !user.password) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    res.status(200).json({
      success: true,
      token: generateToken(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (error) {
    logger.error('CustomerAuth.login', 'Customer login failed', error);
    next(error);
  }
};
