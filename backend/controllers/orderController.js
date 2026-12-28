const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const CouponUsage = require('../models/CouponUsage');
const IssuedCoupon = require('../models/IssuedCoupon');
const Offer = require('../models/Offer');
const OfferAnalytics = require('../models/OfferAnalytics');
const Cart = require('../models/Cart');
const InventoryLog = require('../models/InventoryLog');
const Content = require('../models/Content');
const { _redeemIssuedCoupon } = require('./issuedCouponController');
const { ownerFilter: buildOwnerFilter, findCustomerUsage, getActiveUsedCount, checkCampaignRestriction } = require('./couponController');

/**
 * Helper to generate order number
 */
const { randomBytes } = require('crypto');

const generateOrderNumber = () => {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = randomBytes(4).toString('hex').toUpperCase();

  return `KB-${timePart}-${randomPart}`;
};
/**
 * @desc    Place a new order with atomic stock decrement and server-side price verification
 * @route   POST /api/orders
 * @access  Private/Public (Authenticated customer or guest with details)
 */
const placeOrder = async (req, res, next) => {
  try {
    const {
      items,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      paymentMethod = 'Cash on Delivery (COD)',
      couponCode,
      shippingNotes,
    } = req.body;

    // Determine customer info & guest session
    const userId = req.user ? req.user._id : null;
    const guestId = req.headers['x-guest-id'] || req.body.guestId || req.body.guestSessionId || null;
    const name = customerName || (req.user ? req.user.name : null);
    const email = customerEmail || (req.user ? req.user.email : null);
    const phone = customerPhone || (req.user ? req.user.phone : null);

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order items array cannot be empty.',
      });
    }

    if (!name || !email || !phone || !shippingAddress) {
      return res.status(400).json({
        success: false,
        message: 'Please provide customer name, email, phone, and shipping address.',
      });
    }

    // Load shipping settings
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
    } catch {
      // Use defaults
    }

    // Step 1: Validate stock & fetch real prices from MongoDB
    const extractImgUrl = (img) => (typeof img === 'object' ? (img?.url || '') : (img || ''));
    const orderItems = [];
    const itemCategoryIds = [];
    let subtotal = 0;
    const inventoryAdjustments = []; // To execute atomically or rollback

    for (const item of items) {
      const prodId = item.productId || item.id;
      const product = await Product.findOne({
        $or: [{ id: prodId }, { _id: prodId.match(/^[0-9a-fA-F]{24}$/) ? prodId : null }],
      });

      if (!product || product.status !== 'active') {
        return res.status(400).json({
          success: false,
          message: `Product '${item.name || prodId}' is no longer available.`,
        });
      }

      if (product.categoryId) itemCategoryIds.push(product.categoryId);

      let unitPrice = product.basePrice || product.price;
      let comparePrice = product.comparePrice || product.mrp || unitPrice;
      let availableStock = product.stockQuantity || 0;
      let colorName = item.colorName || item.color || item.selectedColor || 'Default';
      let colorCode = '#3D2314';
      let styleName = item.styleName || item.style || '';
      let sku = product.baseSku || product.sku || '';
      let image = extractImgUrl(product.images && product.images[0]) || extractImgUrl(product.imageUrls && product.imageUrls[0]) || '';
      let targetVariantId = item.variantId || null;

      if (Array.isArray(product.variants) && product.variants.length > 0) {
        let matchedVariant = null;
        if (item.variantId) {
          matchedVariant = product.variants.find((v) => v.id === item.variantId);
        } else if (item.colorName || item.color || item.selectedColor) {
          matchedVariant = product.variants.find(
            (v) =>
              v.colorName?.toLowerCase() ===
              (item.colorName || item.color || item.selectedColor)?.toLowerCase()
          );
        }

        if (matchedVariant) {
          targetVariantId = matchedVariant.id;
          colorName = matchedVariant.colorName || colorName;
          colorCode = matchedVariant.colorCode || colorCode;
          styleName = matchedVariant.styleName || styleName;
          unitPrice = matchedVariant.price ?? matchedVariant.discountedPrice ?? unitPrice;
          comparePrice = matchedVariant.comparePrice ?? matchedVariant.originalPrice ?? unitPrice;
          availableStock = typeof matchedVariant.stock === 'number' ? matchedVariant.stock : availableStock;
          sku = matchedVariant.sku || sku;
          image = extractImgUrl(matchedVariant.image) || extractImgUrl(matchedVariant.images && matchedVariant.images[0]) || image;
        }
      }

      const requestedQty = Math.max(1, parseInt(item.quantity, 10) || 1);

      // Check stock availability
      if (availableStock < requestedQty) {
        return res.status(400).json({
          success: false,
          message: `Insufficient inventory for '${product.name} (${colorName})'. Only ${availableStock} unit(s) remaining in stock.`,
        });
      }

      subtotal += unitPrice * requestedQty;

      orderItems.push({
        productId: product.id || product._id.toString(),
        variantId: targetVariantId,
        productName: product.name,
        name: product.name,
        slug: product.slug,
        sku,
        colorName,
        selectedColor: colorName,
        colorCode,
        styleName,
        quantity: requestedQty,
        purchasePrice: unitPrice,
        price: unitPrice,
        comparePrice,
        mrp: comparePrice,
        image,
        imageUrl: image,
        brand: product.brand || 'KILLEON BAGS',
      });

      inventoryAdjustments.push({
        product,
        variantId: targetVariantId,
        colorName,
        quantity: requestedQty,
        previousStock: availableStock,
      });
    }

    // Payment failure pre-check — never consume coupon or stock on failed payment
    const isCOD = paymentMethod.toLowerCase().includes('cod');
    const requestedPaymentStatus = String(req.body.paymentStatus || '').trim().toLowerCase();
    if (req.body.simulatePaymentFailure === true || requestedPaymentStatus === 'failed') {
      return res.status(400).json({
        success: false,
        paymentFailed: true,
        message: 'Payment failed. Order was not placed and your coupon was not consumed.',
      });
    }
    // Coupons only transition to USED after payment succeeds (or confirmed COD placement)
    const shouldRedeemNow = isCOD || requestedPaymentStatus !== 'pending';

    // Step 2: Validate coupon discount if provided (authoritative backend check)
    let discount = 0;
    let validatedCoupon = null;
    let validatedCouponDoc = null;
    let issuedCouponCode = null;
    let issuedCouponDoc = null;

    if (couponCode) {
      const cleanCode = couponCode.trim().toUpperCase();

      // Check IssuedCoupon first (QR system)
      const issuedOwnerQuery = userId
        ? guestId
          ? { couponCode: cleanCode, $or: [{ customerId: userId }, { customerId: null, guestSessionId: guestId }] }
          : { couponCode: cleanCode, customerId: userId }
        : { couponCode: cleanCode, guestSessionId: guestId };

      const issuedCoupon = await IssuedCoupon.findOne(issuedOwnerQuery);

      if (issuedCoupon) {
        if (issuedCoupon.status === 'REDEEMED') {
          return res.status(400).json({
            success: false,
            isAlreadyUsed: true,
            status: 'ALREADY_USED',
            message: 'This coupon has already been used.',
          });
        }
        if (issuedCoupon.status === 'CANCELLED' || issuedCoupon.status === 'EXPIRED' || new Date(issuedCoupon.expiryDate) < new Date()) {
          return res.status(400).json({
            success: false,
            status: 'EXPIRED',
            message: 'This coupon has expired or been cancelled.',
          });
        }

        const offer = await Offer.findById(issuedCoupon.offerId);
        if (offer) {
          const offerStatus = (offer.campaignStatus || offer.status || '').toUpperCase();
          if (offerStatus === 'INACTIVE') {
            return res.status(400).json({ success: false, status: 'INACTIVE', message: 'This offer campaign is currently inactive.' });
          }
          if (offerStatus === 'EXPIRED' || (offer.expiryDate && new Date(offer.expiryDate) < new Date())) {
            return res.status(400).json({ success: false, status: 'EXPIRED', message: 'This offer campaign has expired.' });
          }
        }

        const minOrder = issuedCoupon.minOrderValue || 0;
        if (subtotal < minOrder) {
          return res.status(400).json({
            success: false,
            message: `Minimum order of ₹${minOrder.toLocaleString('en-IN')} required for coupon '${cleanCode}'.`,
          });
        }

        if (issuedCoupon.discountType === 'PERCENTAGE') {
          const rawDiscount = (subtotal * issuedCoupon.discountValue) / 100;
          discount = issuedCoupon.maxDiscount ? Math.min(rawDiscount, issuedCoupon.maxDiscount) : rawDiscount;
        } else if (issuedCoupon.discountType === 'FIXED') {
          discount = Math.min(issuedCoupon.discountValue, subtotal);
        }
        validatedCoupon = cleanCode;
        issuedCouponCode = cleanCode;
        issuedCouponDoc = issuedCoupon;
      } else {
        // Check if this code belongs to another user's personal QR coupon
        const belongsToOther = await IssuedCoupon.exists({ couponCode: cleanCode });
        if (belongsToOther) {
          return res.status(403).json({
            success: false,
            message: 'This personal QR coupon belongs to another customer.',
          });
        }

        // Fall back to admin Coupon model
        const coupon = await Coupon.findOne({ code: cleanCode });
        if (!coupon) {
          return res.status(404).json({
            success: false,
            message: `Coupon '${cleanCode}' does not exist.`,
          });
        }
        if (!coupon.active || coupon.status !== 'active') {
          return res.status(400).json({
            success: false,
            status: 'INACTIVE',
            message: `Coupon '${cleanCode}' is currently inactive.`,
          });
        }
        if (coupon.expiryDate && new Date() > coupon.expiryDate) {
          return res.status(400).json({
            success: false,
            status: 'EXPIRED',
            message: `Coupon '${cleanCode}' has expired.`,
          });
        }
        if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
          return res.status(400).json({
            success: false,
            status: 'GLOBAL_LIMIT_REACHED',
            message: `Coupon '${cleanCode}' has reached its global usage limit.`,
          });
        }

        if (Array.isArray(coupon.eligibleCategoryIds) && coupon.eligibleCategoryIds.length > 0) {
          const hasCatMatch = itemCategoryIds.some((cid) => coupon.eligibleCategoryIds.includes(cid));
          if (!hasCatMatch) {
            return res.status(400).json({
              success: false,
              message: `Coupon '${cleanCode}' is restricted to selected categories.`,
            });
          }
        }

        const perCustomerLimit = coupon.perCustomerLimit || 1;
        if (userId || guestId) {
          const usageDoc = await findCustomerUsage(cleanCode, userId, guestId);
          const activeUsed = getActiveUsedCount(usageDoc);
          if (activeUsed >= perCustomerLimit) {
            return res.status(400).json({
              success: false,
              status: 'USED',
              isAlreadyUsed: true,
              message: `You have already used coupon '${cleanCode}'.`,
            });
          }

          const restrictedBy = await checkCampaignRestriction(coupon._id, userId, guestId);
          if (restrictedBy) {
            return res.status(400).json({
              success: false,
              status: 'CAMPAIGN_RESTRICTED',
              isCampaignRestricted: true,
              message: `You have already redeemed a coupon from the "${restrictedBy}" campaign.`,
            });
          }
        }

        const minOrder = coupon.minOrderValue || coupon.minOrder || 0;
        if (subtotal < minOrder) {
          return res.status(400).json({
            success: false,
            message: `Coupon '${cleanCode}' requires a minimum order of ₹${minOrder.toLocaleString('en-IN')}.`,
          });
        }

        if (coupon.type === 'percentage' || coupon.type === 'percent') {
          const rawDiscount = (subtotal * coupon.discountValue) / 100;
          discount = coupon.maxDiscountAmount ? Math.min(rawDiscount, coupon.maxDiscountAmount) : rawDiscount;
        } else if (coupon.type === 'fixed' || coupon.type === 'flat') {
          discount = Math.min(coupon.discountValue, subtotal);
        } else if (coupon.type === 'free_shipping') {
          discount = 0;
        }
        validatedCoupon = cleanCode;
        validatedCouponDoc = coupon;
      }
    }

    // Step 3: Calculate shipping & total
    let shippingFee = subtotal >= freeShippingThreshold || (validatedCoupon === 'FREESHIP' && subtotal > 0) ? 0 : flatShippingFee;
    const total = Math.max(0, subtotal - discount + shippingFee);

    // Pre-generate IDs so atomic coupon reservation links directly to this order
    const preOrderObjectId = new mongoose.Types.ObjectId();
    const preOrderIdStr = preOrderObjectId.toString();
    const orderNumber = await generateOrderNumber();

    // Track atomic coupon reservation so we can roll back if stock/order creation fails
    let reservedAdminCoupon = null;
    let reservedUsageDocId = null;
    let reservedIssuedCouponId = null;

    const rollbackReservedCoupon = async () => {
      try {
        if (reservedUsageDocId) {
          await CouponUsage.updateOne(
            { _id: reservedUsageDocId, 'usageHistory.orderId': preOrderIdStr },
            {
              $pull: { usageHistory: { orderId: preOrderIdStr } },
              $inc: { usedCount: -1 },
              $set: { status: 'ACTIVE' },
            }
          );
        }
        if (reservedAdminCoupon) {
          await Coupon.updateOne({ _id: reservedAdminCoupon._id }, { $inc: { usageCount: -1 } });
        }
        if (reservedIssuedCouponId) {
          await IssuedCoupon.updateOne(
            { _id: reservedIssuedCouponId, orderId: orderNumber },
            { $set: { status: 'CLAIMED', redeemedAt: null, orderId: null } }
          );
        }
      } catch (rbErr) {
        console.error('[rollbackReservedCoupon] Failed:', rbErr.message);
      }
    };

    // Step 4: Atomic coupon reservation BEFORE stock/order save when shouldRedeemNow is true
    if (validatedCoupon && shouldRedeemNow) {
      if (issuedCouponDoc) {
        const redeemed = await IssuedCoupon.findOneAndUpdate(
          { _id: issuedCouponDoc._id, status: { $in: ['CLAIMED', 'APPLIED'] } },
          {
            $set: {
              status: 'REDEEMED',
              redeemedAt: new Date(),
              orderId: orderNumber,
              ...(userId && !issuedCouponDoc.customerId ? { customerId: userId } : {}),
            },
          },
          { new: true }
        );
        if (!redeemed) {
          return res.status(400).json({
            success: false,
            isAlreadyUsed: true,
            status: 'ALREADY_USED',
            message: 'This coupon has already been redeemed.',
          });
        }
        reservedIssuedCouponId = redeemed._id;
      } else if (validatedCouponDoc) {
        // 1) Atomic global usageLimit guard
        const globalReserved = await Coupon.findOneAndUpdate(
          {
            _id: validatedCouponDoc._id,
            active: true,
            status: 'active',
            $or: [
              { usageLimit: { $lte: 0 } },
              { $expr: { $lt: ['$usageCount', '$usageLimit'] } },
            ],
          },
          { $inc: { usageCount: 1 } },
          { new: true }
        );
        if (!globalReserved) {
          return res.status(400).json({
            success: false,
            status: 'GLOBAL_LIMIT_REACHED',
            message: `Coupon '${validatedCoupon}' is no longer available or has reached its usage limit.`,
          });
        }
        reservedAdminCoupon = globalReserved;

        // 2) Atomic per-customer CouponUsage reservation
        const perCustomerLimit = validatedCouponDoc.perCustomerLimit || 1;
        if (userId || guestId) {
          const upsertFilter = buildOwnerFilter(userId, guestId, validatedCoupon);
          let usageDoc = await findCustomerUsage(validatedCoupon, userId, guestId);

          if (!usageDoc) {
            try {
              usageDoc = await CouponUsage.findOneAndUpdate(
                upsertFilter,
                {
                  $setOnInsert: {
                    couponCode: validatedCoupon,
                    couponId: validatedCouponDoc._id,
                    customerId: userId || null,
                    guestSessionId: !userId ? (guestId || null) : null,
                    usedCount: 0,
                    status: 'ACTIVE',
                  },
                },
                { upsert: true, new: true }
              );
            } catch (e) {
              if (e.code === 11000) {
                usageDoc = await CouponUsage.findOne(upsertFilter);
              } else {
                await rollbackReservedCoupon();
                throw e;
              }
            }
          }

          const updatedUsage = await CouponUsage.findOneAndUpdate(
            {
              _id: usageDoc._id,
              usedCount: { $lt: perCustomerLimit },
              'usageHistory.orderId': { $ne: preOrderIdStr },
            },
            {
              $inc: { usedCount: 1 },
              $push: {
                usageHistory: {
                  orderId: preOrderIdStr,
                  orderNumber,
                  usedAt: new Date(),
                  discountAmount: Math.round(discount),
                  cancelled: false,
                },
              },
              $set: {
                couponId: validatedCouponDoc._id,
                ...(userId && !usageDoc.customerId ? { customerId: userId } : {}),
              },
            },
            { new: true }
          );

          if (!updatedUsage) {
            await rollbackReservedCoupon();
            return res.status(400).json({
              success: false,
              status: 'USED',
              isAlreadyUsed: true,
              message: `You have already used coupon '${validatedCoupon}'.`,
            });
          }

          reservedUsageDocId = updatedUsage._id;
          if (updatedUsage.usedCount >= perCustomerLimit) {
            await CouponUsage.findByIdAndUpdate(updatedUsage._id, { status: 'LIMIT_REACHED' });
          }

          // 3) Re-check campaign restriction after reserving to defeat concurrent cross-coupon race
          const raceRestrictedBy = await checkCampaignRestriction(validatedCouponDoc._id, userId, guestId);
          if (raceRestrictedBy) {
            await rollbackReservedCoupon();
            return res.status(400).json({
              success: false,
              status: 'CAMPAIGN_RESTRICTED',
              isCampaignRestricted: true,
              message: `You have already redeemed a coupon from the "${raceRestrictedBy}" campaign.`,
            });
          }
        }
      }
    } else if (issuedCouponDoc && !shouldRedeemNow) {
      // Pending online payment: mark as APPLIED at checkout, NOT REDEEMED yet
      await IssuedCoupon.updateOne(
        { _id: issuedCouponDoc._id, status: 'CLAIMED' },
        { $set: { status: 'APPLIED' } }
      );
    }

    let order;
    try {
      // Step 5: Perform stock reduction & write inventory logs
      for (const adj of inventoryAdjustments) {
        const { product, variantId, quantity, previousStock } = adj;
        const newStock = Math.max(0, previousStock - quantity);

        if (variantId && Array.isArray(product.variants)) {
          product.variants = product.variants.map((v) => {
            if (v.id === variantId) {
              return { ...v.toObject(), stock: newStock };
            }
            return v;
          });
          product.stockQuantity = product.variants.reduce((sum, v) => sum + (v.stock || 0), 0);
        } else {
          product.stockQuantity = newStock;
        }

        await product.save();

        await InventoryLog.create({
          productId: product.id || product._id.toString(),
          productName: product.name,
          variantId: variantId || '',
          sku: product.sku || '',
          previousStock,
          adjustment: -quantity,
          newStock,
          reason: `Order placed by ${name}`,
          updatedBy: 'System (Checkout)',
        });
      }

      // Step 6: Create and save order
      const resolvedPaymentStatus = isCOD
        ? 'Pending Delivery'
        : requestedPaymentStatus === 'pending'
          ? 'pending'
          : 'Paid';

      order = await Order.create({
        _id: preOrderObjectId,
        id: orderNumber,
        orderNumber,
        customerId: userId ? userId.toString() : `CUST-${Date.now().toString().slice(-6)}`,
        guestSessionId: guestId,
        userId,
        customerName: name.trim(),
        customerEmail: email.toLowerCase().trim(),
        customerPhone: phone.trim(),
        date: new Date(),
        orderStatus: 'Placed',
        status: 'Placed',
        paymentStatus: resolvedPaymentStatus,
        paymentMethod,
        items: orderItems,
        subtotal,
        discount: Math.round(discount),
        shippingFee,
        total: Math.round(total),
        couponCode: validatedCoupon,
        pricing: {
          subtotal,
          shipping: shippingFee,
          discount: Math.round(discount),
          total: Math.round(total),
          couponCode: validatedCoupon,
        },
        shippingAddress: {
          fullName: shippingAddress.fullName || name,
          phone: shippingAddress.phone || phone,
          street: shippingAddress.street || '',
          houseBuilding: shippingAddress.houseBuilding || '',
          locality: shippingAddress.locality || '',
          city: shippingAddress.city || '',
          state: shippingAddress.state || '',
          pincode: shippingAddress.pincode || '',
          landmark: shippingAddress.landmark || '',
        },
        shippingNotes: shippingNotes || '',
        timeline: [
          {
            status: 'Placed',
            timestamp: new Date(),
            note: `Order placed via ${paymentMethod} (${resolvedPaymentStatus}).`,
          },
        ],
      });
    } catch (saveErr) {
      await rollbackReservedCoupon();
      throw saveErr;
    }

    // Step 7: Clear cart if user had an active cart
    if (userId) {
      await Cart.findOneAndUpdate({ userId }, { $set: { items: [] } });
    } else if (guestId) {
      await Cart.findOneAndUpdate({ guestId }, { $set: { items: [] } });
    }

    // Step 8: Track QR redemption analytics if QR coupon was redeemed
    if (reservedIssuedCouponId && issuedCouponDoc) {
      await Offer.findByIdAndUpdate(issuedCouponDoc.offerId, { $inc: { redeemedCount: 1 } }).catch(() => {});
      await OfferAnalytics.create({
        offerId: issuedCouponDoc.offerId,
        eventType: 'COUPON_REDEEM',
        customerId: userId || null,
        guestSessionId: guestId || null,
        issuedCouponId: reservedIssuedCouponId,
        orderId: order.orderNumber,
        timestamp: new Date(),
      }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      message: `Order #${order.orderNumber} placed successfully!`,
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged in user's own orders
 * @route   GET /api/orders/my-orders
 * @access  Private (Customer or Admin)
 */
const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      $or: [{ userId: req.user._id }, { customerEmail: req.user.email.toLowerCase() }],
    }).sort({ date: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all orders (Admin with search, filters, pagination)
 * @route   GET /api/orders
 * @access  Private/Admin
 */
const getAllOrders = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = {};

    if (req.query.status || req.query.orderStatus) {
      const s = (req.query.status || req.query.orderStatus).toLowerCase();
      query.$or = [{ orderStatus: s }, { status: s }, { orderStatus: new RegExp(`^${s}$`, 'i') }];
    }

    if (req.query.paymentStatus) {
      query.paymentStatus = new RegExp(`^${req.query.paymentStatus}$`, 'i');
    }

    if (req.query.search || req.query.q) {
      const searchPattern = new RegExp((req.query.search || req.query.q).trim(), 'i');
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { orderNumber: searchPattern },
          { id: searchPattern },
          { customerName: searchPattern },
          { customerEmail: searchPattern },
          { customerPhone: searchPattern },
          { trackingNumber: searchPattern },
        ],
      });
    }

    const total = await Order.countDocuments(query);
    const orders = await Order.find(query).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit);

    res.status(200).json({
      success: true,
      count: orders.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single order details by ID or orderNumber
 * @route   GET /api/orders/:id
 * @access  Public / Private (Customer sees their own; Admin sees all)
 */
const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;

    let order = await Order.findOne({ $or: [{ orderNumber: id }, { id }] });
    if (!order && id.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(id);
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order '${id}' not found.`,
      });
    }

    // Permission check: If user is authenticated customer, ensure order belongs to them
    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    if (req.user && !isAdmin) {
      const isOwner =
        (order.userId && order.userId.toString() === req.user._id.toString()) ||
        order.customerEmail.toLowerCase() === req.user.email.toLowerCase();

      if (!isOwner) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only view your own orders.',
        });
      }
    }

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update order status, payment status, tracking number (Admin)
 * @route   PUT /api/orders/:id/status
 * @access  Private/Admin
 */
const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { orderStatus, status, paymentStatus, trackingNumber, shippingNotes, note } = req.body;

    let order = await Order.findOne({ $or: [{ orderNumber: id }, { id }] });
    if (!order && id.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(id);
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order '${id}' not found.`,
      });
    }

    const previousStatus = order.orderStatus || order.status || 'Placed';
    const lower = String(orderStatus || status || previousStatus).trim().toLowerCase();

    let newStatus = 'Placed';
    if (lower === 'confirmed' || lower === 'processing') newStatus = 'Confirmed';
    else if (lower === 'shipped') newStatus = 'Shipped';
    else if (lower === 'out for delivery' || lower === 'out_for_delivery') newStatus = 'Out for Delivery';
    else if (lower === 'delivered') newStatus = 'Delivered';
    else if (lower === 'cancelled') newStatus = 'Cancelled';
    else if (lower === 'refunded') newStatus = 'refunded';
    else if (lower === 'pending') newStatus = 'Placed';

    // Check if order is newly cancelled or refunded or payment failed -> restore inventory & reverse coupon usage!
    const lowerPrev = previousStatus.toLowerCase();
    const lowerPay = (paymentStatus || '').trim().toLowerCase();
    const isNewlyCancelledOrRefunded =
      (newStatus === 'Cancelled' && lowerPrev !== 'cancelled') ||
      (newStatus.toLowerCase() === 'refunded' && lowerPrev !== 'refunded') ||
      (lowerPay === 'refunded' || lowerPay === 'failed');

    if (isNewlyCancelledOrRefunded) {
      if (newStatus === 'Cancelled' && lowerPrev !== 'cancelled') {
        await restoreOrderStock(order, `Cancelled by administrator (was ${previousStatus})`);
      }
      await reverseCouponUsage(order);
    }

    order.orderStatus = newStatus;
    order.status = newStatus;

    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (trackingNumber !== undefined) order.trackingNumber = trackingNumber.trim();
    if (shippingNotes !== undefined) order.shippingNotes = shippingNotes.trim();

    // Add entry to order timeline
    order.timeline.push({
      status: newStatus,
      timestamp: new Date(),
      note: note || `Order status updated to ${newStatus}.`,
    });

    const updatedOrder = await order.save();

    res.status(200).json({
      success: true,
      message: `Order #${order.orderNumber} updated to ${newStatus}.`,
      order: updatedOrder,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Customer cancels own order (eligible if pending/processing)
 * @route   PUT /api/orders/:id/cancel
 * @access  Private (Customer owns order or Admin)
 */
const cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason = 'Cancelled by customer' } = req.body;

    let order = await Order.findOne({ $or: [{ orderNumber: id }, { id }] });
    if (!order && id.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(id);
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order '${id}' not found.`,
      });
    }

    const isAdmin = req.user && (req.user.role === 'admin' || req.user.role === 'superadmin');
    if (!isAdmin) {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required to cancel order.',
        });
      }

      const isOwner =
        (order.userId && order.userId.toString() === req.user._id.toString()) ||
        order.customerEmail.toLowerCase() === req.user.email.toLowerCase();

      if (!isOwner) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only cancel your own orders.',
        });
      }
    }

    // Only allow cancellation if order is not yet shipped or delivered
    const nonCancellable = ['shipped', 'delivered', 'cancelled'];
    if (nonCancellable.includes(order.orderStatus.toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an order that is already ${order.orderStatus}.`,
      });
    }

    order.orderStatus = 'Cancelled';
    order.status = 'Cancelled';
    if (order.paymentStatus === 'paid') {
      order.paymentStatus = 'refunded';
    }

    order.timeline.push({
      status: 'Cancelled',
      timestamp: new Date(),
      note: `Order cancelled. Reason: ${reason}`,
    });

    // Restore stock to catalog
    await restoreOrderStock(order, `Customer cancellation: ${reason}`);
    await reverseCouponUsage(order);

    await order.save();

    res.status(200).json({
      success: true,
      message: `Order #${order.orderNumber} has been successfully cancelled.`,
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Request or update return/exchange for order
 * @route   PUT /api/orders/:id/return
 * @access  Private
 */
const requestReturn = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    let order = await Order.findOne({ $or: [{ orderNumber: id }, { id }] });
    if (!order && id.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(id);
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order '${id}' not found.`,
      });
    }

    if (order.orderStatus !== 'delivered') {
      return res.status(400).json({
        success: false,
        message: 'Return requests can only be initiated on delivered orders.',
      });
    }

    order.returnRequest = {
      requested: true,
      status: 'review_pending',
      reason: reason || 'Customer exchange/return request',
      date: new Date(),
    };

    order.timeline.push({
      status: 'Return Requested',
      timestamp: new Date(),
      note: `Customer initiated return request: ${reason || 'Exchange requested'}.`,
    });

    await order.save();

    res.status(200).json({
      success: true,
      message: 'Return request submitted. Our concierge team will review it within 24 business hours.',
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Idempotent Payment Gateway Callback / Verification handler
 *          Only marks coupons USED when payment succeeds; releases coupon/stock on failure.
 *          Duplicate callbacks do NOT create duplicate CouponUsage records.
 * @route   POST /api/orders/:id/payment-callback
 * @access  Public / Optional Auth
 */
const handlePaymentCallback = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, transactionId = '' } = req.body;
    const cleanStatus = String(status || '').trim().toLowerCase();

    if (!['paid', 'succeeded', 'success', 'failed', 'abandoned'].includes(cleanStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment status. Expected paid or failed.',
      });
    }

    let order = await Order.findOne({ $or: [{ orderNumber: id }, { id }] });
    if (!order && id.match(/^[0-9a-fA-F]{24}$/)) {
      order = await Order.findById(id);
    }

    if (!order) {
      return res.status(404).json({ success: false, message: `Order '${id}' not found.` });
    }

    // 1. Handle Failed / Abandoned Payment
    if (cleanStatus === 'failed' || cleanStatus === 'abandoned') {
      if (order.paymentStatus === 'failed' || order.orderStatus === 'Cancelled') {
        return res.status(200).json({
          success: true,
          alreadyProcessed: true,
          message: 'Payment failure already processed; coupon remains unused.',
          order,
        });
      }

      const prevStatus = order.orderStatus || order.status || 'Placed';
      order.paymentStatus = 'failed';
      order.orderStatus = 'Cancelled';
      order.status = 'Cancelled';
      order.timeline.push({
        status: 'Cancelled',
        timestamp: new Date(),
        note: `Payment ${cleanStatus}${transactionId ? ` (${transactionId})` : ''}. Coupon was not consumed.`,
      });

      if (prevStatus.toLowerCase() !== 'cancelled') {
        await restoreOrderStock(order, `Payment ${cleanStatus}`);
      }
      await reverseCouponUsage(order);
      await order.save();

      return res.status(200).json({
        success: true,
        paymentFailed: true,
        message: 'Payment failure recorded. Stock restored and coupon remains available.',
        order,
      });
    }

    // 2. Handle Successful Payment — atomic transition ensures duplicate callbacks never double-record usage
    const updatedOrder = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $nin: ['paid', 'Paid'] } },
      {
        $set: { paymentStatus: 'Paid', orderStatus: 'Confirmed', status: 'Confirmed' },
        $push: {
          timeline: {
            status: 'Confirmed',
            timestamp: new Date(),
            note: `Payment confirmed${transactionId ? ` (TXN: ${transactionId})` : ''}.`,
          },
        },
      },
      { new: true }
    );

    if (!updatedOrder) {
      return res.status(200).json({
        success: true,
        alreadyProcessed: true,
        message: 'Payment already confirmed previously (duplicate callback ignored).',
        order,
      });
    }

    // Record coupon redemption idempotently if this order had a coupon
    if (updatedOrder.couponCode) {
      const cleanCode = updatedOrder.couponCode.trim().toUpperCase();
      const actorUserId = updatedOrder.userId || null;
      const actorGuestId = updatedOrder.guestSessionId || req.headers['x-guest-id'] || null;

      // Try QR IssuedCoupon first
      const qrRes = await _redeemIssuedCoupon(cleanCode, updatedOrder.orderNumber, actorUserId, actorGuestId);
      if (!qrRes.success && qrRes.message === 'Coupon not found in issued coupons.') {
        // Admin Coupon — atomic idempotent upsert guarded by orderId
        const coupon = await Coupon.findOne({ code: cleanCode });
        if (coupon) {
          const orderIdStr = updatedOrder._id.toString();
          const filter = buildOwnerFilter(actorUserId, actorGuestId, cleanCode);

          if (filter) {
            let usageDoc = await findCustomerUsage(cleanCode, actorUserId, actorGuestId);
            if (!usageDoc) {
              try {
                usageDoc = await CouponUsage.findOneAndUpdate(
                  filter,
                  {
                    $setOnInsert: {
                      couponCode: cleanCode,
                      couponId: coupon._id,
                      customerId: actorUserId,
                      guestSessionId: !actorUserId ? actorGuestId : null,
                      usedCount: 0,
                      status: 'ACTIVE',
                    },
                  },
                  { upsert: true, new: true }
                );
              } catch (e) {
                if (e.code === 11000) usageDoc = await CouponUsage.findOne(filter);
              }
            }

            if (usageDoc) {
              const limit = coupon.perCustomerLimit || 1;
              const recorded = await CouponUsage.findOneAndUpdate(
                { _id: usageDoc._id, 'usageHistory.orderId': { $ne: orderIdStr } },
                {
                  $inc: { usedCount: 1 },
                  $push: {
                    usageHistory: {
                      orderId: orderIdStr,
                      orderNumber: updatedOrder.orderNumber,
                      usedAt: new Date(),
                      discountAmount: updatedOrder.discount || 0,
                      cancelled: false,
                    },
                  },
                  $set: { couponId: coupon._id },
                },
                { new: true }
              );
              if (recorded) {
                if (recorded.usedCount >= limit) {
                  await CouponUsage.findByIdAndUpdate(recorded._id, { status: 'LIMIT_REACHED' });
                }
                await Coupon.findByIdAndUpdate(coupon._id, { $inc: { usageCount: 1 } });
              }
            }
          } else {
            await Coupon.findByIdAndUpdate(coupon._id, { $inc: { usageCount: 1 } });
          }
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `Payment verified for Order #${updatedOrder.orderNumber}.`,
      order: updatedOrder,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Helper: reverse coupon usage (both admin CouponUsage and QR IssuedCoupon) on cancellation/refund/failure.
 * Marks the usage history entry as cancelled and decrements usedCount safely.
 */
const reverseCouponUsage = async (order) => {
  if (!order.couponCode) return;

  try {
    const cleanCode = order.couponCode.toUpperCase();
    const orderIdStr = order._id.toString();

    // 1. Reverse QR IssuedCoupon if this order redeemed one
    const reversedQr = await IssuedCoupon.findOneAndUpdate(
      { couponCode: cleanCode, orderId: order.orderNumber, status: 'REDEEMED' },
      { $set: { status: 'CLAIMED', redeemedAt: null, orderId: null } },
      { new: true }
    );
    if (reversedQr) {
      await Offer.updateOne(
        { _id: reversedQr.offerId, redeemedCount: { $gt: 0 } },
        { $inc: { redeemedCount: -1 } }
      );
      return;
    }

    // 2. Reverse admin CouponUsage
    const usageDoc = await CouponUsage.findOne({
      couponCode: cleanCode,
      'usageHistory.orderId': orderIdStr,
    });

    if (!usageDoc) return;

    // Atomically mark history entry as cancelled ONLY if currently cancelled: false
    const updatedUsage = await CouponUsage.findOneAndUpdate(
      {
        _id: usageDoc._id,
        'usageHistory.orderId': orderIdStr,
        'usageHistory.cancelled': false,
      },
      {
        $set: { 'usageHistory.$.cancelled': true },
        $inc: { usedCount: -1 },
      },
      { new: true }
    );

    if (updatedUsage) {
      if (updatedUsage.usedCount < 0) {
        await CouponUsage.updateOne({ _id: updatedUsage._id }, { $set: { usedCount: 0 } });
      }
      await CouponUsage.updateOne(
        { _id: updatedUsage._id, status: 'LIMIT_REACHED' },
        { $set: { status: 'ACTIVE' } }
      );
      await Coupon.updateOne(
        { code: cleanCode, usageCount: { $gt: 0 } },
        { $inc: { usageCount: -1 } }
      );
    }
  } catch (err) {
    console.error('[reverseCouponUsage] Failed:', err.message);
  }
};

/**
 * Helper to restore inventory stock on order cancellation
 */
const restoreOrderStock = async (order, reason) => {
  if (!order || !Array.isArray(order.items)) return;

  for (const item of order.items) {
    const product = await Product.findOne({
      $or: [{ id: item.productId }, { _id: item.productId.match(/^[0-9a-fA-F]{24}$/) ? item.productId : null }],
    });

    if (!product) continue;

    const qtyToRestore = item.quantity || 1;
    let prevStock = product.stockQuantity || 0;

    if (item.variantId && Array.isArray(product.variants)) {
      const v = product.variants.find((variant) => variant.id === item.variantId);
      if (v) {
        prevStock = typeof v.stock === 'number' ? v.stock : prevStock;
        v.stock = prevStock + qtyToRestore;
        product.stockQuantity = product.variants.reduce((sum, vr) => sum + (vr.stock || 0), 0);
      }
    } else {
      product.stockQuantity = prevStock + qtyToRestore;
    }

    await product.save();

    await InventoryLog.create({
      productId: product.id || product._id.toString(),
      productName: product.name,
      variantId: item.variantId || '',
      sku: item.sku || '',
      previousStock: prevStock,
      adjustment: qtyToRestore,
      newStock: prevStock + qtyToRestore,
      reason: `Order #${order.orderNumber} ${reason}`,
      updatedBy: 'System (Cancellation Reversal)',
    });
  }
};

module.exports = {
  placeOrder,
  getMyOrders,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  requestReturn,
  handlePaymentCallback,
};
