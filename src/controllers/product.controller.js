const { PrismaClient } = require('@prisma/client');
const { uploadImage } = require('../services/upload.service');
const prisma = new PrismaClient();

exports.createProduct = async (req, res) => {
  try {
    const { 
      title, 
      description, 
      price, 
      commissionPercent, 
      category, 
      imageBase64,
      deliveryType,
      pickupAddress,
      deliveryCost
    } = req.body;
    
    if (req.user.role !== 'VENDOR') {
      return res.status(403).json({ success: false, message: 'Only vendors can create products' });
    }

    // Upload image
    let imageUrl = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400';
    if (imageBase64) {
      imageUrl = await uploadImage(imageBase64);
    }

    const product = await prisma.product.create({
      data: {
        vendorId: req.user.id,
        title,
        description,
        price: parseFloat(price),
        commissionPercent: parseInt(commissionPercent),
        category,
        imageUrl,
        deliveryType: deliveryType || 'BOTH',
        pickupAddress: deliveryType === 'PICKUP' || deliveryType === 'BOTH' ? pickupAddress : null,
        deliveryCost: deliveryType === 'DELIVERY' || deliveryType === 'BOTH' ? parseFloat(deliveryCost || 0) : 0,
        status: 'PENDING',
        isSponsored: false
      }
    });

    res.status(201).json({ success: true, product });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getProducts = async (req, res) => {
  try {
    const { status, category, vendorId } = req.query;
    
    const where = {};
    if (status) where.status = status;
    if (category && category !== 'all') where.category = category;
    if (vendorId) where.vendorId = vendorId;

    const products = await prisma.product.findMany({
      where,
      include: {
        vendor: {
          select: { 
            id: true, 
            name: true, 
            email: true, 
            phone: true,
            verificationStatus: true
          }
        }
      },
      orderBy: [
        { isSponsored: 'desc' }, // Sponsored first
        { createdAt: 'desc' }
      ]
    });

    res.json({ success: true, count: products.length, products });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const categories = await prisma.product.findMany({
      where: { status: 'APPROVED' },
      select: { category: true },
      distinct: ['category']
    });

    const categoryList = categories.map(c => c.category).sort();
    
    res.json({ success: true, categories: categoryList });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.toggleSponsorship = async (req, res) => {
  try {
    const { id } = req.params;
    
    const product = await prisma.product.findUnique({ where: { id } });
    
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    if (product.vendorId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const updated = await prisma.product.update({
      where: { id },
      data: { 
        isSponsored: !product.isSponsored,
        sponsoredAt: !product.isSponsored ? new Date() : null
      }
    });

    res.json({ 
      success: true, 
      product: updated,
      message: updated.isSponsored ? 'Product sponsored!' : 'Sponsorship removed'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getProductById = async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: {
        vendor: {
          select: { 
            id: true, 
            name: true, 
            email: true, 
            phone: true,
            verificationStatus: true
          }
        }
      }
    });

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateProduct = async (req, res) => {
  try {
    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    if (product.vendorId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const updated = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...req.body,
        price: req.body.price ? parseFloat(req.body.price) : undefined,
        commissionPercent: req.body.commissionPercent ? parseInt(req.body.commissionPercent) : undefined,
        deliveryCost: req.body.deliveryCost ? parseFloat(req.body.deliveryCost) : undefined
      }
    });

    res.json({ success: true, product: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteProduct = async (req, res) => {
  try {
    const product = await prisma.product.findUnique({ where: { id: req.params.id } });
    
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    if (product.vendorId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await prisma.product.delete({ where: { id: req.params.id } });

    res.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.approveProduct = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Admin only' });
    }

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: { status: 'APPROVED' }
    });

    res.json({ success: true, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createProduct: exports.createProduct,
  getProducts: exports.getProducts,
  getCategories: exports.getCategories,
  toggleSponsorship: exports.toggleSponsorship,
  getProductById: exports.getProductById,
  updateProduct: exports.updateProduct,
  deleteProduct: exports.deleteProduct,
  approveProduct: exports.approveProduct
};