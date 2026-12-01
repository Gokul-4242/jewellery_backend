const dns = require('dns');
const net = require('net');
const mongoose = require('mongoose');
const logger = require('../utils/logger');

/**
 * Resolves hostnames via c-ares (respecting dns.setServers) before falling back to OS getaddrinfo.
 */
const publicDnsLookup = (hostname, options, callback) => {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }

  const ipFamily = net.isIP(hostname);
  if (ipFamily) {
    if (options && options.all) {
      return callback(null, [{ address: hostname, family: ipFamily }]);
    }
    return callback(null, hostname, ipFamily);
  }

  const resolveFn = options && options.family === 6 ? dns.resolve6 : dns.resolve4;
  const resolvedFamily = options && options.family === 6 ? 6 : 4;

  resolveFn(hostname, (err, addresses) => {
    if (!err && Array.isArray(addresses) && addresses.length > 0) {
      if (options && options.all) {
        return callback(null, addresses.map((address) => ({ address, family: resolvedFamily })));
      }
      return callback(null, addresses[0], resolvedFamily);
    }
    return dns.lookup(hostname, options, callback);
  });
};

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || '';
    const options = {};

    // Bypass broken ISP/Windows DNS for MongoDB Atlas SRV and shard host lookups.
    if (uri.startsWith('mongodb+srv://') || uri.includes('.mongodb.net')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      options.lookup = publicDnsLookup;
    }

    const conn = await mongoose.connect(uri, options);
    logger.info('Database', `MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error('Database', `Database Connection Error: ${error.message}`, error);
    process.exit(1);
  }
};

module.exports = connectDB;
