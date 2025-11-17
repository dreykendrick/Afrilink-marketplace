const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Public checkout - no authentication required
exports.createPublicOrder = async (req, res) => {
  try {
    const { 
      productId, 
      affiliateId, 
      consumerName,
      consumerPhone,
      consumerLocation,
      deliveryType,
      deliveryAddress,
      paymentMethod 
    } = req.body;

    // Validate required fields
    if (!productId || !consumerName || !consumerPhone || !consumerLocation) {
      return res.status(400).json({ 
        success: false, 
        message: 'Missing required fields' 
      });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { vendor: true }
    });

    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    if (product.status !== 'APPROVED') {
      return res.status(400).json({ success: false, message: 'Product not available' });
    }

    // Calculate costs
    const productPrice = product.price;
    const deliveryCost = deliveryType === 'DELIVERY' ? product.deliveryCost : 0;
    const totalAmount = productPrice + deliveryCost;

    const platformFeePercent = parseFloat(process.env.PLATFORM_FEE_PERCENT) || 3;
    const platformFee = (productPrice * platformFeePercent) / 100;
    const affiliateCommission = affiliateId ? (productPrice * product.commissionPercent) / 100 : 0;
    const vendorShare = productPrice - platformFee - affiliateCommission + deliveryCost;

    // Create order
    const order = await prisma.order.create({
      data: {
        productId,
        vendorId: product.vendorId,
        affiliateId: affiliateId || null,
        consumerName,
        consumerPhone,
        consumerLocation,
        deliveryType,
        deliveryAddress: deliveryType === 'DELIVERY' ? deliveryAddress : null,
        deliveryCost,
        totalAmount,
        paymentMethod,
        status: 'PENDING'
      }
    });

    // Create transaction in escrow
    const transaction = await prisma.transaction.create({
      data: {
        orderId: order.id,
        vendorShare,
        affiliateCommission,
        platformFee,
        status: 'ESCROWED'
      }
    });

    // Track affiliate click conversion if applicable
    if (affiliateId) {
      await prisma.affiliateClick.updateMany({
        where: {
          affiliateId,
          productId,
          converted: false
        },
        data: { converted: true }
      });
    }

    res.status(201).json({ 
      success: true, 
      order, 
      transaction,
      message: 'Order created successfully. Please proceed to payment.' 
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Process payment (simulate M-Pesa payment)
exports.processPayment = async (req, res) => {
  try {
    const { orderId, paymentReference } = req.body;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { transaction: true, product: true }
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Update order status to PAID
    await prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'PAID',
        paymentReference
      }
    });

    // Send confirmation SMS/email to consumer
    // TODO: Implement SMS sending with Africa's Talking

    res.json({ 
      success: true, 
      message: 'Payment confirmed! Your order is being processed.',
      confirmationUrl: `${process.env.CLIENT_URL}/confirm/${orderId}`
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Vendor confirms delivery
exports.vendorConfirmDelivery = async (req, res) => {
  try {
    const { orderId } = req.params;
    const vendorId = req.user.id;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { transaction: true }
    });

    if (!order || order.vendorId !== vendorId) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await prisma.order.update({
      where: { id: orderId },
      data: { 
        vendorConfirmed: true,
        status: 'DELIVERED'
      }
    });

    // Check if both confirmed
    if (order.consumerConfirmed) {
      await releaseFunds(orderId);
    }

    res.json({ success: true, message: 'Delivery confirmed by vendor' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Consumer confirms receipt (public endpoint)
exports.consumerConfirmReceipt = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { confirmationCode } = req.body;

    // TODO: Validate confirmation code sent via SMS

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { transaction: true }
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    await prisma.order.update({
      where: { id: orderId },
      data: { 
        consumerConfirmed: true,
        status: 'COMPLETED'
      }
    });

    // Check if both confirmed
    if (order.vendorConfirmed) {
      await releaseFunds(orderId);
    }

    res.json({ success: true, message: 'Thank you for confirming! Payment released.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Release funds after dual confirmation
async function releaseFunds(orderId) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { transaction: true }
  });

  if (order.fundsReleased) return;

  // Update vendor wallet
  await prisma.user.update({
    where: { id: order.vendorId },
    data: {
      walletBalance: {
        increment: order.transaction.vendorShare
      }
    }
  });
 async function releaseFunds(orderId) {
  // ... existing code ...

  // Generate and send receipt
  try {
    await generateReceipt(orderId);
  } catch (error) {
    console.error('Receipt generation failed:', error);
    // Don't fail the transaction if receipt fails
  }
}
  // Update affiliate wallet if applicable
  if (order.affiliateId) {
    await prisma.user.update({
      where: { id: order.affiliateId },
      data: {
        walletBalance: {
          increment: order.transaction.affiliateCommission
        }
      }
    });
  }

  // Mark transaction as completed
  await prisma.transaction.update({
    where: { orderId },
    data: { status: 'COMPLETED' }
  });

  // Mark funds as released
  await prisma.order.update({
    where: { id: orderId },
    data: { 
      fundsReleased: true,
      status: 'COMPLETED'
    }
  });

  // Increment product sales
  await prisma.product.update({
    where: { id: order.productId },
    data: {
      sales: { increment: 1 }
    }
  });

  // TODO: Generate and send receipt
  // generateReceipt(orderId);
}

// Get orders for authenticated users (vendors/affiliates)
exports.getOrders = async (req, res) => {
  try {
    const where = {};

    if (req.user.role === 'VENDOR') {
      where.vendorId = req.user.id;
    } else if (req.user.role === 'AFFILIATE') {
      where.affiliateId = req.user.id;
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        product: true,
        transaction: true,
        vendor: { select: { id: true, name: true, phone: true } },
        affiliate: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createPublicOrder: exports.createPublicOrder,
  processPayment: exports.processPayment,
  vendorConfirmDelivery: exports.vendorConfirmDelivery,
  consumerConfirmReceipt: exports.consumerConfirmReceipt,
  getOrders: exports.getOrders
};