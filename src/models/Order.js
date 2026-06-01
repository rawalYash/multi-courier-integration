'use strict';

const mongoose = require('mongoose');

const SHIPMENT_STATUSES = ['CREATED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'FAILED', 'RTO'];

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    courierPartner: {
      type: String,
      required: true,
      lowercase: true,
    },
    awbNumber: {
      type: String,
      index: true,
      default: null,
    },
    courierOrderId: {
      type: String,
      default: null,
    },
    currentStatus: {
      type: String,
      enum: SHIPMENT_STATUSES,
      default: 'CREATED',
    },
    orderData: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    courierRequest: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    courierResponse: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
    batchId: {
      type: String,
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model('Order', orderSchema);
