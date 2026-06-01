'use strict';

require('dotenv').config();

const express = require('express');
const config = require('./config/env');
const { connectDatabase } = require('./config/database');
const orderRoutes = require('./routes/orderRoutes');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const logger = require('./utils/logger');

const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

app.use((req, _res, next) => {
  req.requestId = req.headers['x-request-id'] || require('uuid').v4();
  next();
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/v1/orders', orderRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    await connectDatabase();
    const server = app.listen(config.PORT, () => {
      logger.info(`Server started on port ${config.PORT} [${config.NODE_ENV}]`);
    });
    return server;
  } catch (err) {
    logger.error('Failed to start server', { error: err.message });
    process.exit(1);
  }
}

// run directly vs required in tests
if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
