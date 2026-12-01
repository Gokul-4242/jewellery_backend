const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const logger = require('../utils/logger');
const { validatePasswordStrength } = require('../utils/validators');

const generateToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d'
  });
};

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  role: user.role
});

const createMailTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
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
    const user = await User.findOne({ $or: searchConditions }).select('+password');

    if (!user || !user.password) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    res.status(200).json({
      success: true,
      token: generateToken(user),
      user: formatUserResponse(user)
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
    const userRole = ['admin', 'staff', 'customer'].includes(requestedRole) ? requestedRole : 'staff';

    if (!userName || !userEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password'
      });
    }

    const strengthError = validatePasswordStrength(password);
    if (strengthError) {
      return res.status(400).json({ success: false, message: strengthError });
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
      message: 'Account created successfully',
      token: generateToken(user),
      user: formatUserResponse(user)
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
      data: formatUserResponse(user)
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
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide current and new passwords' });
    }

    const user = await User.findById(req.user.id).select('+password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (!user.password) {
      return res.status(400).json({ success: false, message: 'Password login is not configured for this account' });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({ success: false, message: 'New password must be different from current password' });
    }

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      return res.status(400).json({ success: false, message: strengthError });
    }

    // Hash new password and invalidate older JWTs via passwordChangedAt
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    user.passwordChangedAt = new Date();
    await user.save();

    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: 'Password updated successfully',
      token,
      user: formatUserResponse(user)
    });
  } catch (error) {
    logger.error('AuthController.updatePassword', 'Password update failed', error);
    next(error);
  }
};

// @desc    Request password reset link
// @route   POST /api/auth/forgotpassword
// @access  Public
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body || {};
    const user = await User.findOne({ email: (email || '').toLowerCase().trim() });

    // Always return generic success to avoid email enumeration
    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account exists for that email, a reset link has been sent.'
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;

    try {
      const transporter = createMailTransporter();
      await transporter.sendMail({
        from: `"VGH Jewellers" <${process.env.SMTP_USER}>`,
        to: user.email,
        subject: 'Password Reset Request – VGH Jewellers',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #1a1a1a; color: #e5e5e5; border-radius: 10px;">
            <h2 style="color: #D4AF37; margin-top: 0;">VGH Jewellers – Password Reset</h2>
            <p>You requested a password reset for your account. Click the button below to set a new password (this link expires in 15 minutes):</p>
            <p style="margin: 24px 0;">
              <a href="${resetUrl}" style="background: #D4AF37; color: #0d0d0d; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold;">Reset Password</a>
            </p>
            <p style="font-size: 13px; color: #aaa;">If you did not request this change, you can safely ignore this email.</p>
          </div>
        `
      });
    } catch (mailError) {
      logger.error('AuthController.forgotPassword', 'Failed to send password reset email', mailError);
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(500).json({ success: false, message: 'Email could not be sent' });
    }

    return res.status(200).json({
      success: true,
      message: 'If an account exists for that email, a reset link has been sent.'
    });
  } catch (error) {
    logger.error('AuthController.forgotPassword', 'Forgot password failed', error);
    next(error);
  }
};

// @desc    Reset password using token
// @route   PUT /api/auth/resetpassword/:token
// @access  Public
exports.resetPassword = async (req, res, next) => {
  try {
    const hashedToken = crypto.createHash('sha256').update(req.params.token || '').digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Reset token is invalid or has expired' });
    }

    const { password } = req.body || {};
    const strengthError = validatePasswordStrength(password);
    if (strengthError) {
      return res.status(400).json({ success: false, message: strengthError });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.passwordChangedAt = new Date();
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully. Please sign in with your new password.'
    });
  } catch (error) {
    logger.error('AuthController.resetPassword', 'Reset password failed', error);
    next(error);
  }
};
