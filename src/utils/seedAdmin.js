const User = require('../models/User');
const bcrypt = require('bcryptjs');

const seedAdmin = async () => {
  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('admin123', salt);

    let admin = await User.findOne({
      $or: [
        { email: 'admin@vgh.com' },
        { role: 'admin' }
      ]
    });

    if (admin) {
      // Ensure admin password is valid and known (admin123)
      const isMatch = admin.password ? await bcrypt.compare('admin123', admin.password) : false;
      if (!isMatch) {
        admin.password = hashedPassword;
        admin.role = 'admin';
        await admin.save();
        console.log(`Admin user password updated to 'admin123' for ${admin.email}`);
      } else {
        console.log(`Admin user verified: ${admin.email}`);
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

    console.log('Default admin user created successfully. Login: admin@vgh.com (or username "admin") | Pass: admin123');
  } catch (error) {
    console.error('Error seeding admin user:', error.message);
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
