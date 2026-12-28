const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Content = require('../models/Content');

/**
 * Helper to get or create cart for user or guest
 */
const findOrCreateCart = async (req) => {
  const userId = req.user ? req.user._id : null;
  const guestId = req.headers['x-guest-id'] || req.query.guestId || req.body.guestId;

  if (!userId && !guestId) {
    return { cart: null, error: 'User or Guest identification required (x-guest-id header or login token).' };
  }

  let cart;
  if (userId) {
    cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = await Cart.create({ userId, items: [] });
    }
  } else {
    cart = await Cart.findOne({ guestId });
    if (!cart) {
      cart = await Cart.create({ guestId, items: [] });
    }
  }

  return { cart, error: null };
};

/**
 * Helper to calculate authoritative totals from MongoDB
 */
const calculateCartTotals = async (items) => {
  let subtotal = 0;
  let totalOriginal = 0;
  let validatedItems = [];

  // Fetch free shipping threshold from settings or default
  let freeShippingThreshold = 1999;
  let flatShippingFee = 199;

  try {
    const settingsDoc = await Content.findOne({ key: 'settings' });
    if (settingsDoc && settingsDoc.data) {
      if (typeof settingsDoc.data.freeShippingThreshold === 'number') {
        freeShippingThreshold = settingsDoc.data.freeShippingThreshold;
      }
      if (typeof settingsDoc.data.flatShippingFee === 'number') {
        flatShippingFee = settingsDoc.data.flatShippingFee;
      }
    }
  } catch (err) {
    console.warn('[CartController] Failed to load shipping settings, using defaults', err.message);
  }

  for (const item of items) {
    // Look up real product in DB
    const product = await Product.findOne({
      $or: [{ id: item.productId }, { _id: item.productId.match(/^[0-9a-fA-F]{24}$/) ? item.productId : null }],
    });

    if (!product || product.status !== 'active') {
      continue; // Skip deactivated or deleted products
    }

    let unitPrice = product.basePrice || product.price || 0;
    let unitOriginalPrice = product.comparePrice || product.mrp || unitPrice;
    let maxStock = product.stockQuantity || 0;
    let colorName = item.color || item.selectedColor || 'Default';
    let variantName = item.variantName || `${colorName} Edition`;
    let sku = product.baseSku || product.sku || '';
    let imageUrl = (product.images && product.images[0]) || (product.imageUrls && product.imageUrls[0]) || '';
    let variantId = item.variantId || null;

    // If variant specified, fetch real variant prices and stock
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      let matchedVariant = null;
      if (item.variantId) {
        matchedVariant = product.variants.find((v) => v.id === item.variantId);
      } else if (item.color || item.selectedColor) {
        matchedVariant = product.variants.find(
          (v) => v.colorName?.toLowerCase() === (item.color || item.selectedColor)?.toLowerCase()
        );
      }

      if (matchedVariant) {
        variantId = matchedVariant.id;
        variantName = matchedVariant.name || `${matchedVariant.colorName} Edition`;
        colorName = matchedVariant.colorName || colorName;
        unitPrice = matchedVariant.price ?? matchedVariant.discountedPrice ?? unitPrice;
        unitOriginalPrice = matchedVariant.comparePrice ?? matchedVariant.originalPrice ?? unitPrice;
        maxStock = typeof matchedVariant.stock === 'number' ? matchedVariant.stock : maxStock;
        sku = matchedVariant.sku || sku;
        imageUrl = matchedVariant.image || (matchedVariant.images && matchedVariant.images[0]) || imageUrl;
      }
    }

    const qty = Math.min(Math.max(1, item.quantity), Math.max(1, maxStock));
    const itemSubtotal = unitPrice * qty;
    const itemOriginalSubtotal = unitOriginalPrice * qty;

    subtotal += itemSubtotal;
    totalOriginal += itemOriginalSubtotal;

    validatedItems.push({
      productId: product.id || product._id.toString(),
      id: product.id || product._id.toString(),
      cartKey: item.cartKey || `${product.id || product._id}__${variantId || colorName}`,
      variantId,
      variantName,
      name: product.name,
      color: colorName,
      selectedColor: colorName,
      style: item.style || '',
      sku,
      imageUrl,
      price: unitPrice,
      originalPrice: unitOriginalPrice,
      discountPercentage:
        unitOriginalPrice > unitPrice && unitOriginalPrice > 0
          ? Math.round(((unitOriginalPrice - unitPrice) / unitOriginalPrice) * 100)
          : 0,
      quantity: qty,
      maxStock,
      itemTotal: itemSubtotal,
    });
  }

  const shipping = subtotal >= freeShippingThreshold || subtotal === 0 ? 0 : flatShippingFee;
  const discount = Math.max(0, totalOriginal - subtotal);
  const total = subtotal + shipping;

  return {
    items: validatedItems,
    summary: {
      subtotal,
      originalTotal: totalOriginal,
      discount,
      shipping,
      freeShippingThreshold,
      total,
      itemCount: validatedItems.reduce((sum, i) => sum + i.quantity, 0),
    },
  };
};

/**
 * @desc    Get user or guest cart
 * @route   GET /api/cart
 * @access  Public (Uses JWT token or x-guest-id)
 */
const getCart = async (req, res, next) => {
  try {
    const { cart, error } = await findOrCreateCart(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const { items, summary } = await calculateCartTotals(cart.items);
    cart.items = items;
    await cart.save();

    res.status(200).json({
      success: true,
      cartId: cart._id,
      items,
      summary,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add item to cart
 * @route   POST /api/cart
 * @access  Public (Uses JWT token or x-guest-id)
 */
const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity = 1, variantId, color, selectedColor, style } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide productId.',
      });
    }

    const { cart, error } = await findOrCreateCart(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    // Verify product exists in DB
    const product = await Product.findOne({
      $or: [{ id: productId }, { _id: productId.match(/^[0-9a-fA-F]{24}$/) ? productId : null }],
    });

    if (!product || product.status !== 'active') {
      return res.status(404).json({
        success: false,
        message: 'Product not found or currently unavailable.',
      });
    }

    // Determine variant & stock
    let targetVariant = null;
    let chosenColor = color || selectedColor || 'Default';
    let availableStock = product.stockQuantity || 0;

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      if (variantId) {
        targetVariant = product.variants.find((v) => v.id === variantId);
      } else if (color || selectedColor) {
        targetVariant = product.variants.find(
          (v) => v.colorName?.toLowerCase() === (color || selectedColor)?.toLowerCase()
        );
      } else {
        targetVariant = product.variants[0];
      }

      if (targetVariant) {
        chosenColor = targetVariant.colorName || chosenColor;
        availableStock = typeof targetVariant.stock === 'number' ? targetVariant.stock : availableStock;
      }
    }

    if (availableStock <= 0) {
      return res.status(400).json({
        success: false,
        message: `The selected item (${chosenColor}) is currently out of stock.`,
      });
    }

    const targetVariantId = targetVariant ? targetVariant.id : null;
    const cartKey = `${product.id || product._id}__${targetVariantId || chosenColor}`;

    // Check if item already exists in cart
    const existingIndex = cart.items.findIndex((item) => item.cartKey === cartKey);

    const qtyToAdd = Math.max(1, parseInt(quantity, 10) || 1);

    if (existingIndex > -1) {
      const currentQty = cart.items[existingIndex].quantity;
      const targetQty = currentQty + qtyToAdd;
      cart.items[existingIndex].quantity = Math.min(targetQty, availableStock);
    } else {
      cart.items.push({
        productId: product.id || product._id.toString(),
        cartKey,
        variantId: targetVariantId,
        variantName: targetVariant ? targetVariant.name : `${chosenColor} Edition`,
        name: product.name,
        color: chosenColor,
        selectedColor: chosenColor,
        style: style || (targetVariant ? targetVariant.styleName : ''),
        sku: targetVariant ? targetVariant.sku : product.sku,
        imageUrl: (targetVariant && targetVariant.image) || (product.images && product.images[0]) || '',
        price: targetVariant ? targetVariant.price : product.basePrice,
        quantity: Math.min(qtyToAdd, availableStock),
        maxStock: availableStock,
      });
    }

    // Re-verify and calculate totals from DB
    const { items, summary } = await calculateCartTotals(cart.items);
    cart.items = items;
    await cart.save();

    res.status(200).json({
      success: true,
      message: `Added ${product.name} to cart.`,
      cartId: cart._id,
      items,
      summary,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update quantity of an item in cart
 * @route   PUT /api/cart/:itemId
 * @access  Public
 */
const updateCartItemQuantity = async (req, res, next) => {
  try {
    const { itemId } = req.params; // matches cartKey, variantId, or productId
    const { quantity } = req.body;

    if (quantity == null || isNaN(Number(quantity))) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid quantity number.',
      });
    }

    const newQty = parseInt(quantity, 10);
    const { cart, error } = await findOrCreateCart(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    if (newQty <= 0) {
      // Remove item if quantity is zero or less
      cart.items = cart.items.filter(
        (i) => i.cartKey !== itemId && i.variantId !== itemId && i.productId !== itemId && i.id !== itemId
      );
    } else {
      const item = cart.items.find(
        (i) => i.cartKey === itemId || i.variantId === itemId || i.productId === itemId || i.id === itemId
      );

      if (!item) {
        return res.status(404).json({
          success: false,
          message: `Item '${itemId}' not found in cart.`,
        });
      }

      item.quantity = newQty;
    }

    const { items, summary } = await calculateCartTotals(cart.items);
    cart.items = items;
    await cart.save();

    res.status(200).json({
      success: true,
      message: 'Cart updated.',
      items,
      summary,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Remove item from cart
 * @route   DELETE /api/cart/:itemId
 * @access  Public
 */
const removeCartItem = async (req, res, next) => {
  try {
    const { itemId } = req.params;
    const { cart, error } = await findOrCreateCart(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    cart.items = cart.items.filter(
      (i) => i.cartKey !== itemId && i.variantId !== itemId && i.productId !== itemId && i.id !== itemId
    );

    const { items, summary } = await calculateCartTotals(cart.items);
    cart.items = items;
    await cart.save();

    res.status(200).json({
      success: true,
      message: 'Item removed from cart.',
      items,
      summary,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Clear entire cart
 * @route   DELETE /api/cart
 * @access  Public
 */
const clearCart = async (req, res, next) => {
  try {
    const { cart, error } = await findOrCreateCart(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    cart.items = [];
    await cart.save();

    res.status(200).json({
      success: true,
      message: 'Cart cleared successfully.',
      items: [],
      summary: {
        subtotal: 0,
        originalTotal: 0,
        discount: 0,
        shipping: 0,
        total: 0,
        itemCount: 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItemQuantity,
  removeCartItem,
  clearCart,
};
