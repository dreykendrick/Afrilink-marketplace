const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth.middleware');
const {
  getPendingProducts,
  approveProduct,
  rejectProduct,
  getAnalytics,
  getAllOrders
} = require('../controllers/admin.controller');

router.use(protect);
router.use(authorize('ADMIN'));

router.get('/products/pending', getPendingProducts);
router.put('/products/:id/approve', approveProduct);
router.put('/products/:id/reject', rejectProduct);
router.get('/analytics', getAnalytics);
router.get('/orders', getAllOrders);

module.exports = router;
