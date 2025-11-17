const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth.middleware');
const {
  trackClick,
  getAffiliateStats,
  generateAffiliateLink
} = require('../controllers/affiliate.controller');

router.post('/track', trackClick);
router.get('/stats', protect, authorize('AFFILIATE'), getAffiliateStats);
router.get('/link/:productId', protect, authorize('AFFILIATE'), generateAffiliateLink);

module.exports = router;
