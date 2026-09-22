const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const logger = require('../utils/logger');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '30d'
  });
};

const escapeRegex = (text) => text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, username, identifier, id, password } = req.body;
    const loginId = (email || username || identifier || id || '').trim();

    if (!loginId || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email or username and password'
      });
    }

    const safeRegex = new RegExp(`^${escapeRegex(loginId)}$`, 'i');
    const emailPrefixRegex = new RegExp(`^${escapeRegex(loginId)}@`, 'i');

    const searchConditions = [
      { email: safeRegex },
      { name: safeRegex },
      { phone: loginId }
    ];

    if (!loginId.includes('@')) {
      searchConditions.push({ email: emailPrefixRegex });
    }

    // Find user by email, prefix before @, name, or phone
    const user = await User.findOne({ $or: searchConditions });

    if (!user || !user.password) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    res.status(200).json({
      success: true,
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role: user.role
      }
    });
  } catch (error) {
    logger.error('AuthController.login', 'Login failed', error);
    next(error);
  }
};

// @desc    Register user (admin / staff)
// @route   POST /api/auth/register, POST /api/auth/signup
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, fullName, email, password, phone, role } = req.body;

    const userName = (name || fullName || '').trim();
    const userEmail = (email || '').trim().toLowerCase();
    const userPhone = (phone || '').trim();
    const requestedRole = (role || '').trim().toLowerCase();
    const userRole = ['admin', 'staff', 'customer'].includes(requestedRole) ? requestedRole : 'admin';

    if (!userName || !userEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        { email: new RegExp(`^${escapeRegex(userEmail)}$`, 'i') },
        ...(userPhone ? [{ phone: userPhone }] : [])
      ]
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email or phone already exists'
      });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: userName,
      email: userEmail,
      phone: userPhone,
      password: hashedPassword,
      role: userRole
    });

    res.status(201).json({
      success: true,
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role: user.role
      }
    });
  } catch (error) {
    logger.error('AuthController.register', 'Registration failed', error);
    next(error);
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.status(200).json({
      success: true,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role: user.role
      }
    });
  } catch (error) {
    logger.error('AuthController.getMe', 'Failed to fetch profile', error);
    next(error);
  }
};

// @desc    Update password
// @route   PUT /api/auth/updatepassword
// @access  Private
exports.updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide current and new passwords' });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    logger.error('AuthController.updatePassword', 'Password update failed', error);
    next(error);
  }
};
