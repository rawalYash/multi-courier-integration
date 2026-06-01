'use strict';

const config = require('../config/env');
const UrbaneBoltCourier = require('./urbanebolt/UrbaneBoltCourier');
const MockCourier = require('./mockcourier/MockCourier');

const registry = new Map();

registry.set('urbanebolt', new UrbaneBoltCourier(config.couriers.urbanebolt));
registry.set('mockcourier', new MockCourier({}));

function getCourier(partnerName) {
  const adapter = registry.get(partnerName.toLowerCase());
  if (!adapter) {
    const supported = Array.from(registry.keys());
    const err = new Error(`Unknown courier partner: "${partnerName}". Supported: ${supported.join(', ')}`);
    err.code = 'UNKNOWN_COURIER';
    err.supportedCouriers = supported;
    throw err;
  }
  return adapter;
}

function getSupportedCouriers() {
  return Array.from(registry.keys());
}

module.exports = { getCourier, getSupportedCouriers };
