const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  role: { type: String, enum: ['admin', 'staff', 'customer'], default: 'staff' },
  password: { type: String, select: false },
  passwordChangedAt: { type: Date },
  resetPasswordToken: { type: String },
  resetPasswordExpire: { type: Date },
  totalSpend: { type: Number, default: 0 } // Customer module metric
}, { timestamps: true });

/**
 * Returns true if the user's password was changed after the given JWT issued-at timestamp (in seconds).
 */
userSchema.methods.changedPasswordAfter = function (jwtTimestamp) {
  if (!this.passwordChangedAt || !jwtTimestamp) {
    return false;
  }
  const changedTimestamp = Math.floor(this.passwordChangedAt.getTime() / 1000);
  return jwtTimestamp < changedTimestamp;
};

module.exports = mongoose.model('User', userSchema);
