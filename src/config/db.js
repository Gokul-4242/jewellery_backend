const mongoose = require('mongoose');
const logger = require('../utils/logger');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    logger.info('Database', `MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error('Database', `Database Connection Error: ${error.message}`, error);
    process.exit(1);
  }
};

module.exports = connectDB;
