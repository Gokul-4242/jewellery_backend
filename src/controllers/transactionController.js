const Transaction = require('../models/Transaction');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const Rate = require('../models/Rate');
const AuditLog = require('../models/AuditLog');
const crypto = require('crypto');
const logger = require('../utils/logger');
const { resolveMetalRate } = require('../utils/priceHelper');

const calculatePrice = (product, reqItem, rateDoc) => {
  const rate = resolveMetalRate(product.material, rateDoc);
  const appliedWeight = Number(reqItem.weight ?? product.weight) || 0;
  const wastagePercent = Number(product.wastagePercent) || 0;
  const makingCharge = Number(product.makingCharge) || 0;
  const stoneCost = Number(product.stoneCost) || 0;
  const wastedWeight = appliedWeight + (appliedWeight * (wastagePercent / 100));
  const finalPrice = Math.round((wastedWeight * rate) + makingCharge + stoneCost);

  return { rateAtTime: rate, finalPrice };
};

// @desc    Create a new billing transaction with atomic stock deductions and audit
// @route   POST /api/transactions
// @access  Private/Admin
exports.createTransaction = async (req, res, next) => {
  try {
    const { customerId, customerName, items, gst, discount, exchangeAmount, status, paymentStatus, deadline, idempotencyKey } = req.body;
    
    // Idempotency check 
    if (idempotencyKey) {
      const existing = await Transaction.findOne({ invoiceNo: idempotencyKey });
      if (existing) {
        return res.status(200).json({ success: true, data: existing, message: 'Returning existing transaction (idempotency key match).' });
      }
    }

    const currentRates = await Rate.findOne().sort({ updatedAt: -1 });
    if (!currentRates) return res.status(400).json({ success: false, message: 'Current global rates not set.' });

    let totalAmount = 0;
    const transactionItems = [];

    // Phase 1: Verify & Calculate Backend Price
    for (const item of items) {
      if (item.productId) {
        const product = await Product.findById(item.productId);
        if (!product) return res.status(404).json({ success: false, message: `Product ${item.productId} not found.` });

        const { rateAtTime, finalPrice } = calculatePrice(product, item, currentRates);

        transactionItems.push({
          productId: product._id,
          name: product.name,
          weight: item.weight || product.weight,
          rateAtTime,
          makingCharge: product.makingCharge,
          wastagePercent: product.wastagePercent,
          finalPrice
        });

        totalAmount += finalPrice;
      } else {
        // Custom/Bespoke item without a pre-existing product ID
        transactionItems.push({
          name: item.name || 'Custom Item',
          weight: item.weight || 0,
          rateAtTime: currentRates.gold22k, // Default reference
          makingCharge: item.makingCharges || 0,
          wastagePercent: item.wastage || 0,
          finalPrice: item.total || 0
        });
        totalAmount += (item.total || 0);
      }
    }

    const finalBillAmount = Math.round((totalAmount + (gst || 0)) - (discount || 0) - (exchangeAmount || 0));

    // Phase 2: Atomic Stock Deduction (Strict check)
    for (const item of items) {
      if (!item.productId) continue; // Skip stock deduction for custom items

      const qty = item.quantity || 1;
      const inv = await Inventory.findOneAndUpdate(
        { productId: item.productId, stock: { $gte: qty } },
        { $inc: { stock: -qty }, $set: { lastUpdatedAt: Date.now() } },
        { new: true }
      );


      if (!inv) {
         // Fail gracefully without multi-doc transaction overhead, as per simplified strategy
         return res.status(400).json({ success: false, message: `Insufficient stock for product ${item.productId}.` });
      }
      
      await AuditLog.create({
        entity: 'stock',
        entityId: item.productId,
        action: 'admin_billing_deduction',
        payload: { change: -qty, reason: 'invoice_generated', newStock: inv.stock }
      });
    }

    // Phase 3: Record Transaction
    const invoiceNo = idempotencyKey || `INV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const transaction = await Transaction.create({
      invoiceNo,
      customerName: customerName || 'Unknown Customer',
      items: transactionItems,
      gst: gst || 0,
      discount: discount || 0,
      exchangeAmount: exchangeAmount || 0,
      totalAmount: finalBillAmount,
      status: status || 'Pending',
      paymentStatus: paymentStatus || 'Paid',
      deadline: deadline 
    });


    await AuditLog.create({
      entity: 'transaction',
      entityId: transaction._id,
      action: 'created',
      payload: { invoiceNo, totalAmount: finalBillAmount }
    });

    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    logger.error('TransactionController.createTransaction', 'Transaction creation failed', error);
    next(error);
  }
};

// @desc    Get all transactions
// @route   GET /api/transactions
// @access  Private/Admin
exports.getTransactions = async (req, res, next) => {
  try {
    const transactions = await Transaction.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: transactions });
  } catch (error) {
    logger.error('TransactionController.getTransactions', 'Failed to fetch transactions', error);
    next(error);
  }
};

// @desc    Update a transaction (status/deadline)
// @route   PUT /api/transactions/:id
// @access  Private/Admin
exports.updateTransaction = async (req, res, next) => {
  try {
    const transaction = await Transaction.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }

    res.status(200).json({ success: true, data: transaction });
  } catch (error) {
    logger.error('TransactionController.updateTransaction', 'Transaction update failed', error);
    next(error);
  }
};

