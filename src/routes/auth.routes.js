const express = require('express');
const router = express.Router();
const { register, login, getMe, sendOtp, verifyOtp, updateProfile } = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth.middleware');

router.post('/register', register);
router.post('/login', login);
router.post('/otp/send', sendOtp);
router.post('/otp/verify', verifyOtp);
router.patch('/profile', protect, updateProfile);
router.get('/me', protect, getMe);

module.exports = router;
