'use strict';

const mongoose = require('mongoose');

// append-only — never update or delete, only insert
const trackingHistorySchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      index: true,
    },
    awbNumber: {
      type: String,
      required: true,
      index: true,
    },
    courierPartner: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      required: true,
    },
    statusDescription: {
      type: String,
      default: null,
    },
    location: {
      type: String,
      default: null,
    },
    eventTimestamp: {
      type: Date,
      default: null,
    },
    rawPayload: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

module.exports = mongoose.model('TrackingHistory', trackingHistorySchema);
