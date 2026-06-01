'use strict';

const { v4: uuidv4 } = require('uuid');
const pLimit = require('p-limit');
const Order = require('../models/Order');
const TrackingHistory = require('../models/TrackingHistory');
const Batch = require('../models/Batch');
const { getCourier } = require('../couriers/CourierRegistry');
const config = require('../config/env');
const logger = require('../utils/logger');

async function createOrder(orderPayload) {
  const { courier_partner: courierPartner, ...orderData } = orderPayload;

  const courier = getCourier(courierPartner);

  const existingOrder = await Order.findOne({ orderId: orderData.orderId });
  if (existingOrder) {
    logger.info('Duplicate order submission, returning existing', { orderId: orderData.orderId });
    return existingOrder;
  }

  const orderDoc = new Order({
    orderId: orderData.orderId,
    courierPartner: courierPartner.toLowerCase(),
    orderData,
    currentStatus: 'CREATED',
  });

  await orderDoc.save();

  try {
    const { courierOrderId, awbNumber, rawResponse } = await courier.createShipment(orderData);

    orderDoc.courierOrderId = courierOrderId;
    orderDoc.awbNumber = awbNumber;
    orderDoc.courierRequest = orderData;
    orderDoc.courierResponse = rawResponse;
    orderDoc.currentStatus = awbNumber ? 'CREATED' : 'FAILED';
    await orderDoc.save();

    if (awbNumber) {
      await TrackingHistory.create({
        orderId: orderDoc.orderId,
        awbNumber,
        courierPartner: courierPartner.toLowerCase(),
        status: 'CREATED',
        statusDescription: 'Shipment created successfully',
        eventTimestamp: new Date(),
        rawPayload: rawResponse,
      });
    }

    logger.info('Order created', { orderId: orderDoc.orderId, awbNumber, courierPartner });
    return orderDoc;
  } catch (err) {
    orderDoc.currentStatus = 'FAILED';
    orderDoc.lastError = err.message;
    orderDoc.courierRequest = orderData;
    await orderDoc.save();

    logger.error('Order creation failed', {
      orderId: orderDoc.orderId,
      courierPartner,
      errorCode: err.code,
      error: err.message,
    });
    throw err;
  }
}

async function trackOrder(orderId) {
  const order = await Order.findOne({ orderId });
  if (!order) {
    const err = new Error(`Order not found: ${orderId}`);
    err.code = 'ORDER_NOT_FOUND';
    err.httpStatus = 404;
    throw err;
  }

  const courier = getCourier(order.courierPartner);
  const trackingResult = await courier.trackShipment(order.awbNumber);

  if (trackingResult.history && trackingResult.history.length > 0) {
    const inserts = trackingResult.history.map((event) => ({
      orderId: order.orderId,
      awbNumber: order.awbNumber,
      courierPartner: order.courierPartner,
      status: event.status,
      statusDescription: event.description,
      location: event.location,
      eventTimestamp: event.timestamp ? new Date(event.timestamp) : new Date(),
      rawPayload: event.raw || event,
    }));

    // ordered:false so a single duplicate doesn't abort the whole batch
    await TrackingHistory.insertMany(inserts, { ordered: false }).catch(() => {});
  }

  if (trackingResult.status && trackingResult.status !== order.currentStatus) {
    order.currentStatus = trackingResult.status;
    await order.save();
  }

  const history = await TrackingHistory.find({ orderId }).sort({ eventTimestamp: -1 });

  return {
    orderId: order.orderId,
    awbNumber: order.awbNumber,
    courierPartner: order.courierPartner,
    currentStatus: order.currentStatus,
    trackingHistory: history,
  };
}

async function cancelOrder(orderId) {
  const order = await Order.findOne({ orderId });
  if (!order) {
    const err = new Error(`Order not found: ${orderId}`);
    err.code = 'ORDER_NOT_FOUND';
    err.httpStatus = 404;
    throw err;
  }

  if (order.currentStatus === 'CANCELLED') {
    return order;
  }

  if (['DELIVERED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(order.currentStatus)) {
    const err = new Error(`Cannot cancel order in status: ${order.currentStatus}`);
    err.code = 'CANCEL_NOT_ALLOWED';
    err.httpStatus = 409;
    throw err;
  }

  const courier = getCourier(order.courierPartner);
  const { rawResponse } = await courier.cancelShipment(order.awbNumber);

  order.currentStatus = 'CANCELLED';
  order.courierResponse = rawResponse;
  await order.save();

  await TrackingHistory.create({
    orderId: order.orderId,
    awbNumber: order.awbNumber,
    courierPartner: order.courierPartner,
    status: 'CANCELLED',
    statusDescription: 'Order cancelled by merchant',
    eventTimestamp: new Date(),
    rawPayload: rawResponse,
  });

  logger.info('Order cancelled', { orderId: order.orderId });
  return order;
}

async function createBulkOrders(orders) {
  const batchId = uuidv4();
  const limit = pLimit(config.bulk.concurrencyLimit);

  const batchDoc = await Batch.create({
    batchId,
    totalOrders: orders.length,
    status: 'PROCESSING',
  });

  const tasks = orders.map((orderPayload) =>
    limit(async () => {
      try {
        const order = await createOrder({ ...orderPayload });
        return {
          orderId: orderPayload.orderId,
          success: true,
          awbNumber: order.awbNumber,
          courierOrderId: order.courierOrderId,
        };
      } catch (err) {
        return {
          orderId: orderPayload.orderId,
          success: false,
          errorCode: err.code || 'CREATE_FAILED',
          errorMessage: err.message,
        };
      }
    })
  );

  const results = await Promise.all(tasks);

  const successCount = results.filter((r) => r.success).length;
  const failureCount = results.length - successCount;

  batchDoc.results = results;
  batchDoc.successCount = successCount;
  batchDoc.failureCount = failureCount;
  batchDoc.status = failureCount === 0 ? 'COMPLETED' : successCount === 0 ? 'FAILED' : 'PARTIAL';
  await batchDoc.save();

  logger.info('Bulk order batch completed', { batchId, total: orders.length, successCount, failureCount });

  return { batchId, results, successCount, failureCount, status: batchDoc.status };
}

async function getBatch(batchId) {
  const batch = await Batch.findOne({ batchId });
  if (!batch) {
    const err = new Error(`Batch not found: ${batchId}`);
    err.code = 'BATCH_NOT_FOUND';
    err.httpStatus = 404;
    throw err;
  }
  return batch;
}

module.exports = { createOrder, trackOrder, cancelOrder, createBulkOrders, getBatch };
