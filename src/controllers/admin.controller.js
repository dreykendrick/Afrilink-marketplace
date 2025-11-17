const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

exports.getPendingProducts = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Admin only' });
    }

    const products = await prisma.product.findMany({
      where: { status: 'PENDING' },
      include: {
        vendor: {
          select: { id: true, name: true, email: true, phone: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ success: true, count: products.length, products });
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

    // TODO: Send notification to vendor

    res.json({ success: true, message: 'Product approved', product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.rejectProduct = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Admin only' });
    }

    const { reason } = req.body;

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: { status: 'REJECTED' }
    });

    // TODO: Send notification to vendor with reason

    res.json({ success: true, message: 'Product rejected', product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAnalytics = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Admin only' });
    }

    const [
      totalUsers,
      totalProducts,
      totalOrders,
      totalRevenue,
      pendingProducts,
      activeVendors,
      activeAffiliates
    ] = await Promise.all([
      prisma.user.count(),
      prisma.product.count({ where: { status: 'APPROVED' } }),
      prisma.order.count({ where: { fundsReleased: true } }),
      prisma.transaction.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { platformFee: true }
      }),
      prisma.product.count({ where: { status: 'PENDING' } }),
      prisma.user.count({ where: { role: 'VENDOR' } }),
      prisma.user.count({ where: { role: 'AFFILIATE' } })
    ]);

    const analytics = {
      totalUsers,
      totalProducts,
      totalOrders,
      platformRevenue: totalRevenue._sum.platformFee || 0,
      pendingProducts,
      activeVendors,
      activeAffiliates
    };

    res.json({ success: true, analytics });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllOrders = async (req, res) => {
  try {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Admin only' });
    }

    const orders = await prisma.order.findMany({
      include: {
        product: true,
        vendor: { select: { name: true, phone: true } },
        affiliate: { select: { name: true } },
        transaction: true
      },
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getPendingProducts: exports.getPendingProducts,
  approveProduct: exports.approveProduct,
  rejectProduct: exports.rejectProduct,
  getAnalytics: exports.getAnalytics,
  getAllOrders: exports.getAllOrders
};
