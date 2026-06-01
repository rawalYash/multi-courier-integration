'use strict';

const { validationResult } = require('express-validator');
const orderService = require('../services/orderService');
const { getSupportedCouriers } = require('../couriers/CourierRegistry');
const logger = require('../utils/logger');

function handleValidationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        fields: errors.array().map((e) => ({ field: e.path, message: e.msg })),
      },
    });
  }
  return null;
}

async function createOrder(req, res, next) {
  const validationError = handleValidationErrors(req, res);
  if (validationError) return;

  try {
    const order = await orderService.createOrder(req.body);
    res.status(201).json({
      success: true,
      data: {
        orderId: order.orderId,
        awbNumber: order.awbNumber,
        courierOrderId: order.courierOrderId,
        courierPartner: order.courierPartner,
        status: order.currentStatus,
        createdAt: order.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function trackOrder(req, res, next) {
  try {
    const { order_id } = req.params;
    const result = await orderService.trackOrder(order_id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const { order_id } = req.params;
    const order = await orderService.cancelOrder(order_id);
    res.json({
      success: true,
      data: {
        orderId: order.orderId,
        status: order.currentStatus,
        updatedAt: order.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createBulkOrders(req, res, next) {
  const validationError = handleValidationErrors(req, res);
  if (validationError) return;

  try {
    const { orders } = req.body;
    const result = await orderService.createBulkOrders(orders);
    const httpStatus = result.failureCount === orders.length ? 422 : result.failureCount > 0 ? 207 : 201;

    res.status(httpStatus).json({
      success: result.failureCount === 0,
      data: {
        batchId: result.batchId,
        status: result.status,
        summary: {
          total: orders.length,
          succeeded: result.successCount,
          failed: result.failureCount,
        },
        results: result.results,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getBatch(req, res, next) {
  try {
    const { batch_id } = req.params;
    const batch = await orderService.getBatch(batch_id);
    res.json({ success: true, data: batch });
  } catch (err) {
    next(err);
  }
}

module.exports = { createOrder, trackOrder, cancelOrder, createBulkOrders, getBatch };
