'use strict';

const BaseCourier = require('../BaseCourier');
const { v4: uuidv4 } = require('uuid');
const logger = require('../../utils/logger');

class MockCourier extends BaseCourier {
  constructor(config) {
    super(config);
    this.name = 'mockcourier';
  }

  async createShipment(normalizedOrder) {
    logger.info('MockCourier createShipment', { orderId: normalizedOrder.orderId });
    const awbNumber = `MCK${Date.now()}`;
    const courierOrderId = `MCK-ORD-${uuidv4().slice(0, 8).toUpperCase()}`;
    return {
      courierOrderId,
      awbNumber,
      rawResponse: {
        mock: true,
        orderId: normalizedOrder.orderId,
        awb: awbNumber,
        shipment_id: courierOrderId,
        status: 'CREATED',
      },
    };
  }

  async trackShipment(awbNumber) {
    logger.info('MockCourier trackShipment', { awbNumber });
    return {
      status: 'IN_TRANSIT',
      history: [
        { status: 'CREATED', description: 'Shipment created', location: 'Origin Warehouse', timestamp: new Date(Date.now() - 86400000).toISOString() },
        { status: 'PICKED_UP', description: 'Package picked up', location: 'Origin City', timestamp: new Date(Date.now() - 43200000).toISOString() },
        { status: 'IN_TRANSIT', description: 'In transit to destination', location: 'Hub City', timestamp: new Date().toISOString() },
      ],
      rawResponse: { mock: true, awb: awbNumber },
    };
  }

  async cancelShipment(awbNumber) {
    logger.info('MockCourier cancelShipment', { awbNumber });
    return { success: true, rawResponse: { mock: true, awb: awbNumber, cancelled: true } };
  }
}

module.exports = MockCourier;
