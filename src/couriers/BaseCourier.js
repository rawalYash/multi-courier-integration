'use strict';

class BaseCourier {
  constructor(config) {
    if (new.target === BaseCourier) {
      throw new Error('BaseCourier is abstract — instantiate a concrete adapter instead');
    }
    this.config = config;
    this.name = 'base';
  }

  async createShipment(normalizedOrder) {
    throw new Error(`${this.constructor.name}.createShipment() not implemented`);
  }

  async trackShipment(awbNumber) {
    throw new Error(`${this.constructor.name}.trackShipment() not implemented`);
  }

  async cancelShipment(awbNumber) {
    throw new Error(`${this.constructor.name}.cancelShipment() not implemented`);
  }
}

module.exports = BaseCourier;
