'use strict';

const logger = require('../utils/logger');
const { getSupportedCouriers } = require('../couriers/CourierRegistry');

function errorHandler(err, req, res, next) {
  const requestId = req.headers['x-request-id'] || 'unknown';

  logger.error('Request error', {
    requestId,
    orderId: req.body?.orderId || req.params?.order_id,
    courierPartner: req.body?.courier_partner,
    errorCode: err.code,
    errorType: err.constructor.name,
    message: err.message,
    stack: process.env.NODE_ENV !== 'production' ? err.stack : undefined,
  });

  if (err.code === 'UNKNOWN_COURIER') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'UNKNOWN_COURIER_PARTNER',
        message: err.message,
        supportedCouriers: getSupportedCouriers(),
      },
    });
  }

  if (err.code === 'ORDER_NOT_FOUND' || err.code === 'BATCH_NOT_FOUND') {
    return res.status(404).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
  }

  if (err.code === 'CANCEL_NOT_ALLOWED') {
    return res.status(409).json({
      success: false,
      error: { code: err.code, message: err.message },
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data validation failed',
        fields: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
      },
    });
  }

  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      error: { code: 'DUPLICATE_ORDER_ID', message: 'An order with this ID already exists' },
    });
  }

  if (err.httpStatus && err.httpStatus < 500) {
    return res.status(err.httpStatus).json({
      success: false,
      error: { code: err.code || 'COURIER_ERROR', message: err.message },
    });
  }

  const isProd = process.env.NODE_ENV === 'production';
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProd ? 'An unexpected error occurred' : err.message,
    },
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: `Route ${req.method} ${req.path} does not exist`,
    },
  });
}

module.exports = { errorHandler, notFoundHandler };
