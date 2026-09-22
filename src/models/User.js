const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  role: { type: String, enum: ['admin', 'staff', 'customer'], default: 'customer' },
  password: { type: String },
  totalSpend: { type: Number, default: 0 } // Customer module metric
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
