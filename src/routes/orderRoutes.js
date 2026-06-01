'use strict';

const express = require('express');
const orderController = require('../controllers/orderController');
const { createOrderValidator, bulkOrderValidator } = require('../middleware/validators');

const router = express.Router();

// /bulk must come before /:order_id to avoid Express treating "bulk" as an id param
router.post('/bulk', bulkOrderValidator, orderController.createBulkOrders);
router.get('/batches/:batch_id', orderController.getBatch);
router.post('/', createOrderValidator, orderController.createOrder);
router.get('/:order_id/track', orderController.trackOrder);
router.post('/:order_id/cancel', orderController.cancelOrder);

module.exports = router;
