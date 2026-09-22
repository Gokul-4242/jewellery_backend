const Order = require('../models/Order');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const Rate = require('../models/Rate');
const Cart = require('../models/Cart');
const AuditLog = require('../models/AuditLog');
const { calculateProductPrice } = require('../utils/priceHelper');
const pincodeService = require('../services/pincodeService');
const logger = require('../utils/logger');

const generateOrderNumber = () => {
  const timestamp = Date.now().toString().slice(-6);
  const random = Math.floor(100 + Math.random() * 900);
  return `VGH-ORD-${timestamp}${random}`;
};

// @desc    Checkout and place customer order with full shipping information
// @route   POST /api/orders/checkout, POST /api/orders
// @access  Public / Optional Auth
exports.checkout = async (req, res, next) => {
  try {
    const {
      shippingAddress,
      billingAddress,
      items: rawItems,
      paymentMethod = 'COD',
      notes,
      guestId
    } = req.body;

    // 1. Validate Shipping Address
    if (!shippingAddress) {
      return res.status(400).json({
        success: false,
        message: 'Shipping address is required'
      });
    }

    const {
      fullName,
      phone,
      email,
      addressLine1,
      address,
      street,
      addressLine2,
      apartment,
      city,
      state,
      pincode,
      country = 'India'
    } = shippingAddress;

    const resolvedAddressLine1 = (addressLine1 || address || street || '').trim();
    const resolvedFullName = (fullName || req.user?.name || '').trim();
    const resolvedPhone = (phone || req.user?.phone || '').trim();
    const resolvedEmail = (email || req.user?.email || '').trim();
    const resolvedCity = (city || '').trim();
    const resolvedState = (state || '').trim();
    const resolvedPincode = (pincode || '').trim();

    if (!resolvedFullName || !resolvedPhone || !resolvedAddressLine1 || !resolvedCity || !resolvedPincode) {
      return res.status(400).json({
        success: false,
        message: 'Please provide full name, phone number, address line 1, city, and PIN code.'
      });
    }

    // 2. Fetch live gold and silver rates
    const currentRates = await Rate.findOne().sort({ updatedAt: -1 }) || {
      gold24k: 15648,
      gold22k: 14719,
      silver: 270
    };

    // 3. Resolve Items (either explicitly provided or retrieved from user's Cart)
    let checkoutItems = [];
    let cartToClean = null;

    if (Array.isArray(rawItems) && rawItems.length > 0) {
      checkoutItems = rawItems;
    } else {
      // Find from cart
      const cartQuery = req.user?.id
        ? { userId: req.user.id }
        : (guestId || req.headers['x-guest-id'] ? { guestId: guestId || req.headers['x-guest-id'] } : null);

      if (cartQuery) {
        cartToClean = await Cart.findOne(cartQuery);
        if (cartToClean && cartToClean.items.length > 0) {
          checkoutItems = cartToClean.items;
        }
      }
    }

    if (checkoutItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No items provided for checkout and your cart is empty.'
      });
    }

    // 4. Calculate prices and snapshot items
    let subtotal = 0;
    const orderItems = [];

    for (const item of checkoutItems) {
      const productId = item.productId?._id || item.productId;
      const product = await Product.findById(productId);

      if (!product) {
        return res.status(404).json({
          success: false,
          message: `Product ${productId} not found.`
        });
      }

      const qty = Math.max(1, Number(item.quantity) || 1);
      const priceDetails = calculateProductPrice(product, currentRates);
      const itemTotal = priceDetails.unitPrice * qty;
      subtotal += itemTotal;

      const firstImage = (product.images && product.images[0])
        ? (product.images[0].url || product.images[0])
        : '';

      orderItems.push({
        productId: product._id,
        name: product.name,
        sku: product.sku,
        image: firstImage,
        material: product.material,
        weight: product.weight,
        quantity: qty,
        priceSnapshot: priceDetails.unitPrice,
        totalPrice: itemTotal
      });
    }

    // 5. Stock verification (Pass 1: verify all items have sufficient stock)
    const inventoryUpdates = [];
    for (const item of orderItems) {
      const inv = await Inventory.findOne({ productId: item.productId });
      if (inv) {
        if (inv.stock < item.quantity) {
          return res.status(400).json({
            success: false,
            message: `Insufficient stock for "${item.name}". Only ${inv.stock} left in stock.`
          });
        }
        inventoryUpdates.push({ inv, quantity: item.quantity, productId: item.productId });
      }
    }

    // Pass 2: Deduct stock and record audit logs
    for (const { inv, quantity, productId } of inventoryUpdates) {
      inv.stock -= quantity;
      inv.lastUpdatedAt = Date.now();
      await inv.save();

      await AuditLog.create({
        entity: 'stock',
        entityId: productId,
        action: 'online_checkout_deduction',
        payload: { deducted: quantity, remainingStock: inv.stock }
      });
    }

    // 6. Taxes and delivery calculations (3% standard GST on precious jewellery)
    const tax = Math.round(subtotal * 0.03);
    const shippingCharges = 0; // Free insured shipping
    const totalAmount = subtotal + tax + shippingCharges;

    // Delivery timeline estimation
    const deliveryInfo = pincodeService.isValidPincodeFormat(resolvedPincode)
      ? await pincodeService.lookupPincode(resolvedPincode)
      : null;
    const estDays = deliveryInfo?.delivery?.estimatedDays || 4;
    const estimatedDeliveryDate = new Date(Date.now() + estDays * 24 * 60 * 60 * 1000);

    const orderNumber = generateOrderNumber();

    // 7. Create Order Document
    const order = await Order.create({
      orderNumber,
      userId: req.user?._id || req.user?.id || null,
      items: orderItems,
      shippingAddress: {
        fullName: resolvedFullName,
        phone: resolvedPhone,
        email: resolvedEmail,
        addressLine1: resolvedAddressLine1,
        addressLine2: (addressLine2 || apartment || '').trim(),
        city: resolvedCity,
        state: resolvedState || deliveryInfo?.state || 'Tamil Nadu',
        pincode: resolvedPincode,
        country
      },
      billingAddress: billingAddress || {
        fullName: resolvedFullName,
        phone: resolvedPhone,
        addressLine1: resolvedAddressLine1,
        addressLine2: (addressLine2 || apartment || '').trim(),
        city: resolvedCity,
        state: resolvedState || deliveryInfo?.state || 'Tamil Nadu',
        pincode: resolvedPincode,
        country
      },
      subtotal,
      tax,
      shippingCharges,
      totalAmount,
      paymentMethod,
      paymentStatus: paymentMethod === 'COD' ? 'PENDING' : 'PENDING',
      orderStatus: 'PLACED',
      status: 'SUCCESS',
      notes: notes || '',
      estimatedDeliveryDate,
      courierPartner: 'BlueDart / BVC Secured Logistics'
    });

    // 8. Clean up cart if order originated from it
    if (cartToClean) {
      cartToClean.items = [];
      await cartToClean.save();
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: order
    });
  } catch (error) {
    logger.error('OrderController.checkout', 'Checkout failed', error);
    next(error);
  }
};

// Backwards compatibility alias for POST /api/orders
exports.createOrder = exports.checkout;

// @desc    Get order history for logged in customer
// @route   GET /api/orders/my-orders
// @access  Private
exports.getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('items.productId');

    res.status(200).json({
      success: true,
      count: orders.length,
      data: orders
    });
  } catch (error) {
    logger.error('OrderController.getMyOrders', 'Failed to fetch orders', error);
    next(error);
  }
};

// @desc    Get single order details by ID or orderNumber
// @route   GET /api/orders/:id
// @access  Public / Customer
exports.getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let order;

    if (id.startsWith('VGH-ORD-')) {
      order = await Order.findOne({ orderNumber: id }).populate('items.productId');
    } else {
      order = await Order.findById(id).populate('items.productId');
    }

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    logger.error('OrderController.getOrderById', 'Failed to fetch order', error);
    next(error);
  }
};

// @desc    Cancel an order (if still PLACED)
// @route   PUT /api/orders/:id/cancel
// @access  Private / Customer
exports.cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // Authorization check: Must be the customer who placed the order or staff/admin
    const isOwner = order.userId && req.user && (order.userId.toString() === req.user.id || order.userId.toString() === req.user._id?.toString());
    const isStaffOrAdmin = req.user && ['admin', 'staff', 'superadmin'].includes(req.user.role);
    if (order.userId && !isOwner && !isStaffOrAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to cancel this order'
      });
    }

    if (['SHIPPED', 'DELIVERED', 'CANCELLED'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Order cannot be cancelled because it is already ${order.orderStatus}.`
      });
    }

    order.orderStatus = 'CANCELLED';
    order.status = 'FAILED';
    await order.save();

    // Restore inventory stock
    for (const item of order.items) {
      await Inventory.findOneAndUpdate(
        { productId: item.productId },
        { $inc: { stock: item.quantity } }
      );
    }

    res.status(200).json({
      success: true,
      message: 'Order cancelled successfully and inventory restored',
      data: order
    });
  } catch (error) {
    logger.error('OrderController.cancelOrder', 'Order cancellation failed', error);
    next(error);
  }
};
