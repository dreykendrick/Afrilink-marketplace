const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

exports.trackClick = async (req, res) => {
  try {
    const { productId, affiliateId } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;
    const userAgent = req.headers['user-agent'];

    const click = await prisma.affiliateClick.create({
      data: {
        affiliateId,
        productId,
        ipAddress,
        userAgent
      }
    });

    res.json({ success: true, click });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAffiliateStats = async (req, res) => {
  try {
    const affiliateId = req.user.id;

    const clicks = await prisma.affiliateClick.count({
      where: { affiliateId }
    });

    const conversions = await prisma.affiliateClick.count({
      where: { affiliateId, converted: true }
    });

    const orders = await prisma.order.findMany({
      where: { affiliateId },
      include: { transaction: true }
    });

    const totalCommission = orders.reduce((sum, order) => {
      return sum + (order.transaction?.affiliateCommission || 0);
    }, 0);

    const stats = {
      clicks,
      conversions,
      conversionRate: clicks > 0 ? ((conversions / clicks) * 100).toFixed(2) : 0,
      totalCommission,
      orders: orders.length
    };

    res.json({ success: true, stats });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.generateAffiliateLink = async (req, res) => {
  try {
    const { productId } = req.params;
    const affiliateId = req.user.id;

    const product = await prisma.product.findUnique({
      where: { id: productId }
    });

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const affiliateLink = `${process.env.CLIENT_URL}/product/${productId}?ref=${affiliateId}`;

    res.json({ success: true, affiliateLink, product });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
