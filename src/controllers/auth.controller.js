const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

exports.register = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;
    if (!email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'Email, phone, and password required' });
    }
    const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { phone }] } });
    if (existing) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    const verification = await prisma.phoneVerification.findUnique({ where: { phone } });
    if (!verification || !verification.verifiedAt) {
      return res.status(400).json({ success: false, message: 'Phone verification required' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const safeRole = role === 'VENDOR' ? 'VENDOR' : 'AFFILIATE';
    const displayName = name || email.split('@')[0] || 'AfriLink User';
    const user = await prisma.user.create({
      data: {
        name: displayName,
        email,
        phone,
        password: hashedPassword,
        role: safeRole,
        phoneVerified: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        walletBalance: true,
        phoneVerified: true,
        businessName: true,
        country: true,
        city: true,
        profileImageUrl: true,
        aboutVendor: true,
      }
    });
    const token = generateToken(user.id);
    res.status(201).json({ success: true, token, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.sendOtp = async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Phone number required' });
    }
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.phoneVerification.upsert({
      where: { phone },
      update: { code, expiresAt, verifiedAt: null },
      create: { phone, code, expiresAt }
    });

    res.json({ success: true, message: 'OTP sent' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const { phone, code } = req.body;
    if (!phone || !code) {
      return res.status(400).json({ success: false, message: 'Phone and code required' });
    }
    const verification = await prisma.phoneVerification.findUnique({ where: { phone } });
    if (!verification || verification.code !== code) {
      return res.status(400).json({ success: false, message: 'Invalid code' });
    }
    if (verification.expiresAt < new Date()) {
      return res.status(400).json({ success: false, message: 'Code expired' });
    }
    await prisma.phoneVerification.update({
      where: { phone },
      data: { verifiedAt: new Date() }
    });
    res.json({ success: true, message: 'Phone verified' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { businessName, country, city, profileImageUrl, aboutVendor } = req.body;
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { businessName, country, city, profileImageUrl, aboutVendor },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        walletBalance: true,
        phoneVerified: true,
        businessName: true,
        country: true,
        city: true,
        profileImageUrl: true,
        aboutVendor: true,
      }
    });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    const token = generateToken(user.id);
    const { password: _, ...userWithoutPassword } = user;
    res.json({ success: true, token, user: userWithoutPassword });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        walletBalance: true,
        phoneVerified: true,
        businessName: true,
        country: true,
        city: true,
        profileImageUrl: true,
        aboutVendor: true,
      }
    });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
