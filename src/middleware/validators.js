'use strict';

const { body } = require('express-validator');
const { getSupportedCouriers } = require('../couriers/CourierRegistry');

const addressSchema = (prefix) => [
  body(`${prefix}.name`).notEmpty().withMessage('Name is required'),
  body(`${prefix}.address`).notEmpty().withMessage('Address is required'),
  body(`${prefix}.city`).notEmpty().withMessage('City is required'),
  body(`${prefix}.state`).notEmpty().withMessage('State is required'),
  body(`${prefix}.pincode`).notEmpty().withMessage('Pincode is required'),
  body(`${prefix}.mobile`).notEmpty().withMessage('Mobile is required'),
];

const createOrderValidator = [
  body('courier_partner')
    .notEmpty()
    .withMessage('courier_partner is required')
    .custom((val) => {
      const supported = getSupportedCouriers();
      if (!supported.includes(val.toLowerCase())) {
        throw new Error(`Unknown courier_partner "${val}". Supported: ${supported.join(', ')}`);
      }
      return true;
    }),
  body('orderId').notEmpty().withMessage('orderId is required'),
  body('weight').isFloat({ min: 0.01 }).withMessage('weight must be a positive number'),
  body('paymentMode').isIn(['COD', 'PPD']).withMessage('paymentMode must be COD or PPD'),
  ...addressSchema('consignee'),
  ...addressSchema('shipper'),
];

const bulkOrderValidator = [
  body('orders').isArray({ min: 1, max: 100 }).withMessage('orders must be an array of 1–100 items'),
  body('orders.*.courier_partner').notEmpty().withMessage('Each order must have a courier_partner'),
  body('orders.*.orderId').notEmpty().withMessage('Each order must have an orderId'),
  body('orders.*.weight').isFloat({ min: 0.01 }).withMessage('Each order must have a valid weight'),
];

module.exports = { createOrderValidator, bulkOrderValidator };
