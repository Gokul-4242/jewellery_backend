const User = require('../models/User');
const bcrypt = require('bcryptjs');
const logger = require('./logger');

const seedAdmin = async () => {
  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('admin123', salt);

    let admin = await User.findOne({
      $or: [
        { email: 'admin@vgh.com' },
        { role: 'admin' }
      ]
    }).select('+password');

    if (admin) {
      if (admin.passwordChangedAt) {
        logger.info('SeedAdmin', `Admin user verified (custom password set): ${admin.email}`);
        return;
      }
      // Ensure admin password is valid and known (admin123)
      const isMatch = admin.password ? await bcrypt.compare('admin123', admin.password) : false;
      if (!isMatch) {
        admin.password = hashedPassword;
        admin.role = 'admin';
        await admin.save();
        logger.info('SeedAdmin', `Admin user password updated to 'admin123' for ${admin.email}`);
      } else {
        logger.info('SeedAdmin', `Admin user verified: ${admin.email}`);
      }
      return;
    }

    await User.create({
      name: 'Super Admin',
      phone: '0000000000',
      email: 'admin@vgh.com',
      password: hashedPassword,
      role: 'admin'
    });

    logger.info('SeedAdmin', 'Default admin user created successfully. Login: admin@vgh.com | Pass: admin123');
  } catch (error) {
    logger.error('SeedAdmin', 'Error seeding admin user', error);
  }
};

module.exports = seedAdmin;

if (require.main === module) {
  require('dotenv').config();
  const mongoose = require('mongoose');
  mongoose.connect(process.env.MONGO_URI).then(async () => {
    await seedAdmin();
    process.exit(0);
  }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
