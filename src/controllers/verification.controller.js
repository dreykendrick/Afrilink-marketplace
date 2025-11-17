const { PrismaClient } = require('@prisma/client');
const { uploadImage } = require('../services/upload.service');
const prisma = new PrismaClient();

exports.submitVerification = async (req, res) => {
  try {
    const { idDocumentBase64, businessDocumentBase64 } = req.body;
    
    let idDocument = null;
    let businessDocument = null;

    if (idDocumentBase64) {
      idDocument = await uploadImage(idDocumentBase64);
    }

    if (businessDocumentBase64 && req.user.role === 'VENDOR') {
      businessDocument = await uploadImage(businessDocumentBase64);
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        verificationStatus: 'pending',
        idDocument,
        businessDocument: req.user.role === 'VENDOR' ? businessDocument : null
      }
    });

    res.json({ 
      success: true, 
      message: 'Verification documents submitted successfully',
      user: {
        id: user.id,
        verificationStatus: user.verificationStatus
      }
    });
  } catch (error) {
    console.error('Verification submission error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPendingVerifications = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Admin only' });
    }

    const users = await prisma.user.findMany({
      where: {
        verificationStatus: 'pending',
        role: { in: ['VENDOR', 'AFFILIATE'] }
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        verificationStatus: true,
        idDocument: true,
        businessDocument: true,
        createdAt: true
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.approveVerification = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Admin only' });
    }

    const { userId } = req.params;
    const { notes } = req.body;

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        verificationStatus: 'verified',
        verified: true,
        verifiedAt: new Date(),
        verificationNotes: notes || 'Approved by admin'
      }
    });

    res.json({ 
      success: true, 
      message: 'User verified successfully',
      user: {
        id: user.id,
        name: user.name,
        verificationStatus: user.verificationStatus
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.rejectVerification = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Admin only' });
    }

    const { userId } = req.params;
    const { reason } = req.body;

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        verificationStatus: 'rejected',
        verified: false,
        verificationNotes: reason || 'Verification rejected'
      }
    });

    res.json({ 
      success: true, 
      message: 'Verification rejected',
      user: {
        id: user.id,
        name: user.name,
        verificationStatus: user.verificationStatus
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  submitVerification: exports.submitVerification,
  getPendingVerifications: exports.getPendingVerifications,
  approveVerification: exports.approveVerification,
  rejectVerification: exports.rejectVerification
};
