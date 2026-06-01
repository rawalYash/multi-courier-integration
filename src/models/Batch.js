'use strict';

const mongoose = require('mongoose');

const batchSchema = new mongoose.Schema(
  {
    batchId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    totalOrders: { type: Number, required: true },
    successCount: { type: Number, default: 0 },
    failureCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'PARTIAL'],
      default: 'PENDING',
    },
    results: [
      {
        orderId: String,
        success: Boolean,
        awbNumber: String,
        courierOrderId: String,
        errorCode: String,
        errorMessage: String,
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model('Batch', batchSchema);
