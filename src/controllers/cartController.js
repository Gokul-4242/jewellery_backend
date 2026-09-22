const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Rate = require('../models/Rate');
const { calculateProductPrice } = require('../utils/priceHelper');
const logger = require('../utils/logger');

// Helper to resolve cart query from either authenticated user or guest ID
const getCartQuery = (req) => {
  if (req.user && req.user.id) {
    return { userId: req.user.id };
  }
  const guestId = req.headers['x-guest-id'] || req.body?.guestId || req.query?.guestId;
  if (guestId) {
    return { guestId: String(guestId).trim() };
  }
  return null;
};

// Helper to format cart with dynamic live prices based on current market rates
const formatCartWithPrices = async (cart) => {
  if (!cart) return null;

  const currentRates = await Rate.findOne().sort({ updatedAt: -1 }) || {
    gold24k: 15648,
    gold22k: 14719,
    silver: 270
  };

  let subtotal = 0;
  let totalItemsCount = 0;

  const formattedItems = cart.items
    .filter(item => item.productId)
    .map(item => {
      const product = item.productId;
      if (!product || !product.name) {
        return null;
      }

      const priceDetails = calculateProductPrice(product, currentRates);
      const itemTotal = priceDetails.unitPrice * item.quantity;
      subtotal += itemTotal;
      totalItemsCount += item.quantity;

    return {
      productId: product._id,
      name: product.name,
      sku: product.sku,
      category: product.category,
      material: product.material,
      weight: product.weight,
      makingCharge: product.makingCharge,
      wastagePercent: product.wastagePercent,
      stoneCost: product.stoneCost,
      images: product.images || [],
      quantity: item.quantity,
      rateAtTime: priceDetails.rateAtTime,
      unitPrice: priceDetails.unitPrice,
      totalPrice: itemTotal
    };
  });

  return {
    _id: cart._id,
    userId: cart.userId,
    guestId: cart.guestId,
    items: formattedItems.filter(Boolean),
    itemCount: totalItemsCount,
    subtotal,
    ratesApplied: {
      gold24k: currentRates.gold24k,
      gold22k: currentRates.gold22k,
      silver: currentRates.silver
    },
    updatedAt: cart.updatedAt
  };
};

// @desc    Fetch current user's or guest's cart
// @route   GET /api/cart
// @access  Public / Optional Auth
exports.getCart = async (req, res, next) => {
  try {
    const query = getCartQuery(req);
    if (!query) {
      return res.status(200).json({
        success: true,
        data: { items: [], itemCount: 0, subtotal: 0 }
      });
    }

    let cart = await Cart.findOne(query).populate('items.productId');
    if (!cart) {
      cart = await Cart.create({ ...query, items: [] });
    }

    const formatted = await formatCartWithPrices(cart);
    res.status(200).json({
      success: true,
      data: formatted
    });
  } catch (error) {
    logger.error('CartController.getCart', 'Failed to fetch cart', error);
    next(error);
  }
};

// @desc    Add item to cart
// @route   POST /api/cart/add
// @access  Public / Optional Auth
exports.addToCart = async (req, res, next) => {
  try {
    const { productId, quantity, guestId } = req.body;

    if (!productId) {
      return res.status(400).json({ success: false, message: 'Please provide a productId' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    let query = getCartQuery(req);
    if (!query && guestId) {
      query = { guestId: String(guestId).trim() };
    }

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Unable to identify cart. Please provide Authorization header or x-guest-id.'
      });
    }

    let cart = await Cart.findOne(query);
    if (!cart) {
      cart = new Cart({ ...query, items: [] });
    }

    const addQty = Math.max(1, Number(quantity) || 1);
    const itemIndex = cart.items.findIndex(item => item.productId.toString() === productId);

    if (itemIndex > -1) {
      cart.items[itemIndex].quantity += addQty;
    } else {
      cart.items.push({ productId, quantity: addQty });
    }

    await cart.save();
    await cart.populate('items.productId');

    const formatted = await formatCartWithPrices(cart);
    res.status(200).json({
      success: true,
      message: 'Item added to cart successfully',
      data: formatted
    });
  } catch (error) {
    logger.error('CartController.addToCart', 'Failed to add to cart', error);
    next(error);
  }
};

// @desc    Change item quantity in cart
// @route   PUT /api/cart/update
// @access  Public / Optional Auth
exports.updateCart = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;

    if (!productId) {
      return res.status(400).json({ success: false, message: 'Please provide productId' });
    }

    const query = getCartQuery(req);
    if (!query) {
      return res.status(400).json({ success: false, message: 'Cart identification missing' });
    }

    let cart = await Cart.findOne(query);
    if (!cart) {
      return res.status(404).json({ success: false, message: 'Cart not found' });
    }

    const itemIndex = cart.items.findIndex(item => {
      const pId = item.productId?._id ? item.productId._id.toString() : item.productId?.toString();
      const itemId = item._id?.toString();
      return pId === productId || itemId === productId;
    });
    if (itemIndex === -1) {
      return res.status(404).json({ success: false, message: 'Product not found in cart' });
    }

    const newQty = Number(quantity);
    if (newQty <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      cart.items[itemIndex].quantity = newQty;
    }

    await cart.save();
    await cart.populate('items.productId');

    const formatted = await formatCartWithPrices(cart);
    res.status(200).json({
      success: true,
      message: 'Cart updated successfully',
      data: formatted
    });
  } catch (error) {
    logger.error('CartController.updateCart', 'Failed to update cart', error);
    next(error);
  }
};

// @desc    Remove item from cart
// @route   DELETE /api/cart/:id
// @access  Public / Optional Auth
exports.removeFromCart = async (req, res, next) => {
  try {
    const idParam = req.params.id;
    const query = getCartQuery(req);

    if (!query) {
      return res.status(400).json({ success: false, message: 'Cart identification missing' });
    }

    let cart = await Cart.findOne(query);
    if (!cart) {
      return res.status(404).json({ success: false, message: 'Cart not found' });
    }

    cart.items = cart.items.filter(item => {
      const pId = item.productId?._id ? item.productId._id.toString() : item.productId?.toString();
      const itemId = item._id?.toString();
      return pId !== idParam && itemId !== idParam;
    });
    await cart.save();
    await cart.populate('items.productId');

    const formatted = await formatCartWithPrices(cart);
    res.status(200).json({
      success: true,
      message: 'Item removed from cart',
      data: formatted
    });
  } catch (error) {
    logger.error('CartController.removeFromCart', 'Failed to remove from cart', error);
    next(error);
  }
};

// @desc    Clear entire cart
// @route   POST /api/cart/clear, DELETE /api/cart/clear
// @access  Public / Optional Auth
exports.clearCart = async (req, res, next) => {
  try {
    const query = getCartQuery(req);
    if (!query) {
      return res.status(200).json({
        success: true,
        message: 'Cart is empty',
        data: { items: [], itemCount: 0, subtotal: 0 }
      });
    }

    let cart = await Cart.findOne(query);
    if (cart) {
      cart.items = [];
      await cart.save();
    }

    res.status(200).json({
      success: true,
      message: 'Cart cleared successfully',
      data: { items: [], itemCount: 0, subtotal: 0 }
    });
  } catch (error) {
    logger.error('CartController.clearCart', 'Failed to clear cart', error);
    next(error);
  }
};

// @desc    Merge guest cart into logged in user cart
// @route   POST /api/cart/merge
// @access  Private
exports.mergeCart = async (req, res, next) => {
  try {
    const { guestId } = req.body;
    if (!guestId || !req.user?.id) {
      return res.status(400).json({ success: false, message: 'guestId and authenticated user required' });
    }

    const guestCart = await Cart.findOne({ guestId });
    if (!guestCart || guestCart.items.length === 0) {
      const userCart = await Cart.findOne({ userId: req.user.id }).populate('items.productId');
      const formatted = await formatCartWithPrices(userCart);
      return res.status(200).json({ success: true, data: formatted });
    }

    let userCart = await Cart.findOne({ userId: req.user.id });
    if (!userCart) {
      userCart = new Cart({ userId: req.user.id, items: [] });
    }

    // Merge items
    for (const gItem of guestCart.items) {
      const existing = userCart.items.find(i => i.productId.toString() === gItem.productId.toString());
      if (existing) {
        existing.quantity += gItem.quantity;
      } else {
        userCart.items.push(gItem);
      }
    }

    await userCart.save();
    await Cart.deleteOne({ guestId }); // Remove old guest cart
    await userCart.populate('items.productId');

    const formatted = await formatCartWithPrices(userCart);
    res.status(200).json({
      success: true,
      message: 'Cart merged successfully',
      data: formatted
    });
  } catch (error) {
    logger.error('CartController.mergeCart', 'Failed to merge cart', error);
    next(error);
  }
};
