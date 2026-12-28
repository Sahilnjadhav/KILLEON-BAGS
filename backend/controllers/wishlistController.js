const Wishlist = require('../models/Wishlist');
const Product = require('../models/Product');

/**
 * Helper to get or create wishlist for user or guest
 */
const findOrCreateWishlist = async (req) => {
  const userId = req.user ? req.user._id : null;
  const guestId = req.headers['x-guest-id'] || req.query.guestId || req.body.guestId;

  if (!userId && !guestId) {
    return { wishlist: null, error: 'User or Guest identifier required.' };
  }

  let wishlist;
  if (userId) {
    wishlist = await Wishlist.findOne({ userId });
    if (!wishlist) {
      wishlist = await Wishlist.create({ userId, productIds: [] });
    }
  } else {
    wishlist = await Wishlist.findOne({ guestId });
    if (!wishlist) {
      wishlist = await Wishlist.create({ guestId, productIds: [] });
    }
  }

  return { wishlist, error: null };
};

/**
 * @desc    Get user or guest wishlist (with populated products)
 * @route   GET /api/wishlist
 * @access  Public
 */
const getWishlist = async (req, res, next) => {
  try {
    const { wishlist, error } = await findOrCreateWishlist(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    // Populate active products
    const products = await Product.find({
      $or: [
        { id: { $in: wishlist.productIds } },
        { _id: { $in: wishlist.productIds.filter((p) => p.match(/^[0-9a-fA-F]{24}$/)) } },
      ],
      $and: [{ $or: [{ status: 'active' }, { active: true }] }],
    });

    res.status(200).json({
      success: true,
      count: wishlist.productIds.length,
      productIds: wishlist.productIds,
      products,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add product to wishlist (prevent duplicates)
 * @route   POST /api/wishlist
 * @access  Public
 */
const addToWishlist = async (req, res, next) => {
  try {
    const { productId } = req.body;
    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide productId to add to wishlist.',
      });
    }

    const { wishlist, error } = await findOrCreateWishlist(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    // Verify product exists
    const product = await Product.findOne({
      $or: [{ id: productId }, { _id: productId.match(/^[0-9a-fA-F]{24}$/) ? productId : null }],
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    const cleanId = product.id || product._id.toString();

    // Prevent duplicate entries
    if (!wishlist.productIds.includes(cleanId)) {
      wishlist.productIds.push(cleanId);
      await wishlist.save();
    }

    res.status(200).json({
      success: true,
      message: `${product.name} added to your wishlist.`,
      productIds: wishlist.productIds,
      wishlistCount: wishlist.productIds.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Remove product from wishlist
 * @route   DELETE /api/wishlist/:productId
 * @access  Public
 */
const removeFromWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { wishlist, error } = await findOrCreateWishlist(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    wishlist.productIds = wishlist.productIds.filter((id) => id !== productId);
    await wishlist.save();

    res.status(200).json({
      success: true,
      message: 'Product removed from wishlist.',
      productIds: wishlist.productIds,
      wishlistCount: wishlist.productIds.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Clear entire wishlist
 * @route   DELETE /api/wishlist
 * @access  Public
 */
const clearWishlist = async (req, res, next) => {
  try {
    const { wishlist, error } = await findOrCreateWishlist(req);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    wishlist.productIds = [];
    await wishlist.save();

    res.status(200).json({
      success: true,
      message: 'Wishlist cleared.',
      productIds: [],
      wishlistCount: 0,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  clearWishlist,
};
