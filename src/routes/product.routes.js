const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth.middleware');
const {
  createProduct,
  getProducts,
  getCategories,
  toggleSponsorship,
  getProductById,
  updateProduct,
  deleteProduct,
  approveProduct
} = require('../controllers/product.controller');

router.post('/', protect, authorize('VENDOR'), createProduct);
router.get('/', getProducts);
router.get('/categories', getCategories);
router.get('/:id', getProductById);
router.put('/:id', protect, updateProduct);
router.delete('/:id', protect, deleteProduct);
router.post('/:id/sponsor', protect, authorize('VENDOR'), toggleSponsorship);
router.put('/:id/approve', protect, authorize('ADMIN'), approveProduct);

module.exports = router;