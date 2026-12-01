const Transaction = require('../models/Transaction');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const Rate = require('../models/Rate');
const crypto = require('crypto');
const logger = require('../utils/logger');
const { resolveMetalRate } = require('../utils/priceHelper');

// @desc    Create a new billing invoice for existing products
// @route   POST /api/billing/invoice
// @access  Private (Admin / Staff)
exports.createInvoice = async (req, res, next) => {
  try {
    const {
      customerId,
      customerName,
      items,
      gst: rawGst,
      discount: rawDiscount,
      exchangeAmount: rawExchangeAmount,
      status,
      paymentStatus,
      idempotencyKey
    } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one invoice item is required' });
    }

    const latestRate = (await Rate.findOne().sort({ updatedAt: -1 })) || {};
    const gst = Number(rawGst) || 0;
    const discount = Number(rawDiscount) || 0;
    const exchangeAmount = Number(rawExchangeAmount) || 0;

    let itemsSubtotal = 0;
    const processedItems = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }

      const weight = Number(item.weight ?? product.weight) || 0;
      const quantity = Number(item.quantity) || 1;
      const rateAtTime = resolveMetalRate(product.material, latestRate);
      const wastagePercent = Number(product.wastagePercent) || 0;
      const makingCharge = Number(product.makingCharge) || 0;
      const stoneCost = Number(product.stoneCost) || 0;

      const effectiveWeight = weight * (1 + wastagePercent / 100);
      const finalPrice = Number(
        ((effectiveWeight * rateAtTime + makingCharge * weight + stoneCost) * quantity).toFixed(2)
      );

      itemsSubtotal += finalPrice;
      processedItems.push({
        productId: product._id,
        name: product.name,
        code: product.sku,
        purity: product.material,
        weight,
        quantity,
        rateAtTime,
        makingCharge,
        wastagePercent,
        finalPrice
      });

      // Stock Deduction
      await Inventory.findOneAndUpdate(
        { productId: item.productId, stock: { $gte: quantity } },
        { $inc: { stock: -quantity }, $set: { lastUpdatedAt: Date.now() } }
      );
    }

    const totalAmount = Number((itemsSubtotal + gst - discount - exchangeAmount).toFixed(2));
    const invoiceNo = idempotencyKey || `INV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const transaction = await Transaction.create({
      invoiceNo,
      ...(customerId ? { customerId } : {}),
      customerName: customerName || 'Guest',
      items: processedItems,
      gst,
      discount,
      exchangeAmount,
      totalAmount,
      status: status || 'Completed',
      paymentStatus: paymentStatus || 'Paid'
    });

    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    logger.error('BillingController.createInvoice', 'Invoice creation failed', error);
    next(error);
  }
};
