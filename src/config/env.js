'use strict';

require('dotenv').config();

const required = (key) => {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required environment variable: ${key}`);
  return val;
};

module.exports = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '3000', 10),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/courier_platform',

  couriers: {
    urbanebolt: {
      baseUrl: process.env.URBANEBOLT_BASE_URL || 'https://uat.urbanebolt.in',
      username: process.env.URBANEBOLT_USERNAME || '',
      password: process.env.URBANEBOLT_PASSWORD || '',
      customerCode: process.env.URBANEBOLT_CUSTOMER_CODE || '',
      timeoutMs: parseInt(process.env.URBANEBOLT_TIMEOUT_MS || '15000', 10),
      maxRetries: parseInt(process.env.URBANEBOLT_MAX_RETRIES || '3', 10),
      retryDelayMs: parseInt(process.env.URBANEBOLT_RETRY_DELAY_MS || '1000', 10),
    },
  },

  bulk: {
    concurrencyLimit: parseInt(process.env.BULK_CONCURRENCY_LIMIT || '10', 10),
    maxOrders: parseInt(process.env.BULK_MAX_ORDERS || '100', 10),
  },
};
