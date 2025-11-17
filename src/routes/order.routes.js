const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const {
  createPublicOrder,
  processPayment,
  vendorConfirmDelivery,
  consumerConfirmReceipt,
  getOrders
} = require('../controllers/order.controller');

// Public routes (no authentication)
router.post('/public', createPublicOrder);
router.post('/payment', processPayment);
router.post('/:orderId/confirm-receipt', consumerConfirmReceipt);

// Protected routes (authenticated users)
router.get('/', protect, getOrders);
router.post('/:orderId/confirm-delivery', protect, vendorConfirmDelivery);

module.exports = router;