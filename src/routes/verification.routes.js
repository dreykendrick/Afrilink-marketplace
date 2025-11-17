const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth.middleware');
const {
  submitVerification,
  getPendingVerifications,
  approveVerification,
  rejectVerification
} = require('../controllers/verification.controller');

router.post('/submit', protect, submitVerification);
router.get('/pending', protect, authorize('ADMIN'), getPendingVerifications);
router.post('/:userId/approve', protect, authorize('ADMIN'), approveVerification);
router.post('/:userId/reject', protect, authorize('ADMIN'), rejectVerification);

module.exports = router;
