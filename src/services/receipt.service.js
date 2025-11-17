const generateReceipt = async (orderId) => {
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        product: true,
        vendor: { select: { name: true, phone: true, email: true } },
        affiliate: { select: { name: true } },
        transaction: true
      }
    });

    if (!order) {
      throw new Error('Order not found');
    }

    // Generate simple text receipt
    const receipt = `
═══════════════════════════════════════
          AFRILINK MARKETPLACE
           OFFICIAL RECEIPT
═══════════════════════════════════════

Receipt #: ${order.id.substring(0, 8).toUpperCase()}
Date: ${new Date(order.createdAt).toLocaleDateString('en-TZ')}
Time: ${new Date(order.createdAt).toLocaleTimeString('en-TZ')}

───────────────────────────────────────
PRODUCT DETAILS
───────────────────────────────────────
Product: ${order.product.title}
Price: Tsh ${order.product.price.toLocaleString()}
Category: ${order.product.category}

───────────────────────────────────────
BUYER INFORMATION
───────────────────────────────────────
Name: ${order.consumerName}
Phone: ${order.consumerPhone}
Location: ${order.consumerLocation}
Delivery: ${order.deliveryType}
${order.deliveryAddress ? `Address: ${order.deliveryAddress}` : ''}

───────────────────────────────────────
VENDOR INFORMATION
───────────────────────────────────────
Vendor: ${order.vendor.name}
Contact: ${order.vendor.phone}

${order.affiliate ? `───────────────────────────────────────
AFFILIATE INFORMATION
───────────────────────────────────────
Referred by: ${order.affiliate.name}
` : ''}
───────────────────────────────────────
PAYMENT BREAKDOWN
───────────────────────────────────────
Product Price:    Tsh ${order.product.price.toLocaleString()}
Delivery Cost:    Tsh ${order.deliveryCost.toLocaleString()}
                 ─────────────────────
TOTAL PAID:       Tsh ${order.totalAmount.toLocaleString()}

Payment Method: ${order.paymentMethod}
Reference: ${order.paymentReference || 'N/A'}

───────────────────────────────────────
COMMISSION SPLIT
───────────────────────────────────────
Vendor Share:     Tsh ${order.transaction.vendorShare.toLocaleString()}
${order.transaction.affiliateCommission > 0 ? `Affiliate:        Tsh ${order.transaction.affiliateCommission.toLocaleString()}` : ''}
Platform Fee:     Tsh ${order.transaction.platformFee.toLocaleString()}

───────────────────────────────────────
STATUS
───────────────────────────────────────
Order Status: ${order.status}
Vendor Confirmed: ${order.vendorConfirmed ? 'YES ✓' : 'NO'}
Buyer Confirmed: ${order.consumerConfirmed ? 'YES ✓' : 'NO'}
Funds Released: ${order.fundsReleased ? 'YES ✓' : 'NO'}

═══════════════════════════════════════
Thank you for using AfriLink!
For support: support@afrilink.co.tz
═══════════════════════════════════════
    `;

    // In production, you would:
    // 1. Generate PDF using pdfkit or puppeteer
    // 2. Upload to Cloudinary/S3
    // 3. Send via SMS/Email
    // 4. Store URL in database

    console.log('Receipt Generated:', receipt);

    // Update order with receipt
    await prisma.order.update({
      where: { id: orderId },
      data: {
        receiptUrl: `receipt_${orderId}.txt` // In production: actual URL
      }
    });

    return receipt;
  } catch (error) {
    console.error('Receipt generation error:', error);
    throw error;
  }
};

module.exports = { generateReceipt };
