const Product = require('../models/Product');
const InventoryLog = require('../models/InventoryLog');

/**
 * Safely extract a usable image URL from variant or product image fields.
 */
function extractProductImage(product, variant = null) {
  const candidates = [
    variant?.image,
    Array.isArray(variant?.images) ? variant.images[0] : null,
    Array.isArray(product?.images) ? product.images[0] : null,
    Array.isArray(product?.imageUrls) ? product.imageUrls[0] : null,
  ];

  for (const item of candidates) {
    if (!item) continue;
    if (typeof item === 'string' && item.trim()) return item.trim();
    if (typeof item === 'object') {
      const candidateUrl = item.url || item.secure_url || item.path;
      if (typeof candidateUrl === 'string' && candidateUrl.trim()) {
        return candidateUrl.trim();
      }
    }
  }
  return '';
}

/**
 * Build a normalized low-stock alert payload for either a product variant or a standalone product.
 */
function buildLowStockAlert({ product, variant = null, stock, threshold }) {
  const productId = product.id || product._id.toString();
  const variantId = variant ? (variant.id || variant._id?.toString() || null) : null;
  const sku = variant
    ? (variant.sku || product.baseSku || product.sku || 'N/A')
    : (product.sku || product.baseSku || 'N/A');

  const variantName = variant
    ? (
        variant.name ||
        (variant.colorName
          ? `${variant.colorName}${variant.styleName ? ` (${variant.styleName})` : ''}`
          : 'Default Variant')
      )
    : 'Default';

  let status = 'low-stock';
  let alertStatus = 'Low Stock';
  let severity = 'warning';

  if (stock === 0) {
    status = 'out-of-stock';
    alertStatus = 'Out of Stock';
    severity = 'out-of-stock';
  } else if (stock === 1) {
    status = 'critical-stock';
    alertStatus = 'Critical Stock';
    severity = 'critical';
  }

  const productImage = extractProductImage(product, variant);

  return {
    alertKey: `${productId}::${variantId || sku || 'default'}`,
    productId,
    productMongoId: product._id.toString(),
    productName: product.name,
    productSlug: product.slug || '',
    productImage,
    image: productImage,
    variantId,
    variantName,
    sku,
    stock,
    availableStock: stock,
    threshold,
    isOutOfStock: stock === 0,
    status,
    alertStatus,
    severity,
  };
}

/**
 * @desc    Get complete inventory list with variant breakdown and summary KPIs
 * @route   GET /api/inventory
 * @access  Private/Admin
 */
const getInventory = async (req, res, next) => {
  try {
    const products = await Product.find().sort({ name: 1 });

    const inventoryItems = [];
    let totalStockUnits = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    const parsedThreshold = parseInt(req.query.threshold, 10);
    const LOW_STOCK_THRESHOLD = Number.isFinite(parsedThreshold) && parsedThreshold > 0 ? parsedThreshold : 3;

    products.forEach((product) => {
      if (Array.isArray(product.variants) && product.variants.length > 0) {
        product.variants.forEach((v) => {
          const stock = Number(v.stock) || 0;
          totalStockUnits += stock;
          if (stock === 0) outOfStockCount++;
          else if (stock < LOW_STOCK_THRESHOLD) lowStockCount++;

          inventoryItems.push({
            productId: product.id || product._id.toString(),
            productName: product.name,
            productSlug: product.slug,
            variantId: v.id,
            sku: v.sku || product.baseSku,
            colorName: v.colorName,
            colorCode: v.colorCode,
            styleName: v.styleName,
            price: v.price,
            stock,
            status: v.status || product.status,
            isLowStock: stock > 0 && stock < LOW_STOCK_THRESHOLD,
            isOutOfStock: stock === 0,
            image: extractProductImage(product, v),
          });
        });
      } else {
        const stock = Number(product.stockQuantity) || 0;
        totalStockUnits += stock;
        if (stock === 0) outOfStockCount++;
        else if (stock < LOW_STOCK_THRESHOLD) lowStockCount++;

        inventoryItems.push({
          productId: product.id || product._id.toString(),
          productName: product.name,
          productSlug: product.slug,
          variantId: null,
          sku: product.baseSku || product.sku,
          colorName: 'Standard',
          colorCode: '#3D2314',
          styleName: 'Default Edition',
          price: product.basePrice,
          stock,
          status: product.status,
          isLowStock: stock > 0 && stock < LOW_STOCK_THRESHOLD,
          isOutOfStock: stock === 0,
          image: extractProductImage(product),
        });
      }
    });

    res.status(200).json({
      success: true,
      summary: {
        totalSKUs: inventoryItems.length,
        totalStockUnits,
        lowStockCount,
        outOfStockCount,
        lowStockThreshold: LOW_STOCK_THRESHOLD,
      },
      inventory: inventoryItems,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get low stock items only (strictly less than threshold, default < 3 units: 0, 1, or 2)
 * @route   GET /api/inventory/low-stock
 * @access  Private/Admin
 */
const getLowStockAlerts = async (req, res, next) => {
  try {
    const parsedThreshold = parseInt(req.query.threshold, 10);
    const threshold = Number.isFinite(parsedThreshold) && parsedThreshold > 0 ? parsedThreshold : 3;
    const products = await Product.find({ status: 'active' }).sort({ name: 1 });

    const alerts = [];
    const seenKeys = new Set();

    products.forEach((product) => {
      if (Array.isArray(product.variants) && product.variants.length > 0) {
        product.variants.forEach((variant) => {
          const stock = Math.max(0, Number(variant.stock) || 0);
          if (stock < threshold) {
            const alert = buildLowStockAlert({ product, variant, stock, threshold });
            if (!seenKeys.has(alert.alertKey)) {
              seenKeys.add(alert.alertKey);
              alerts.push(alert);
            }
          }
        });
      } else {
        const stock = Math.max(0, Number(product.stockQuantity) || 0);
        if (stock < threshold) {
          const alert = buildLowStockAlert({ product, stock, threshold });
          if (!seenKeys.has(alert.alertKey)) {
            seenKeys.add(alert.alertKey);
            alerts.push(alert);
          }
        }
      }
    });

    // Sort most urgent first: 0 (Out of Stock) -> 1 (Critical) -> 2 (Low Stock), then product name
    alerts.sort((a, b) => a.stock - b.stock || a.productName.localeCompare(b.productName));

    const summary = {
      outOfStockCount: alerts.filter((a) => a.stock === 0).length,
      criticalStockCount: alerts.filter((a) => a.stock === 1).length,
      lowStockCount: alerts.filter((a) => a.stock >= 2 && a.stock < threshold).length,
    };

    res.status(200).json({
      success: true,
      count: alerts.length,
      threshold,
      summary,
      alerts,
    });
  } catch (error) {
    next(error);
  }
};

function computeNextStock(previousStock, { stock, adjustment, type, quantity }) {
  if (stock != null) return Math.max(0, parseInt(stock, 10) || 0);
  if (adjustment != null) return Math.max(0, previousStock + (parseInt(adjustment, 10) || 0));
  const qty = parseInt(quantity, 10) || 0;
  if (type === 'add') return Math.max(0, previousStock + qty);
  if (type === 'subtract') return Math.max(0, previousStock - qty);
  return Math.max(0, qty);
}

/**
 * @desc    Update stock for a specific variant or product
 * @route   PUT /api/inventory/:variantId
 * @access  Private/Admin
 */
const updateStock = async (req, res, next) => {
  try {
    const { variantId } = req.params;
    const { stock, adjustment, type, quantity, reason = 'Manual administrator adjustment' } = req.body;

    if (stock == null && adjustment == null && (type == null || quantity == null)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide either new absolute stock value, adjustment offset, or type & quantity.',
      });
    }

    // Locate product containing this variantId, or with matching ID/SKU
    const product = await Product.findOne({
      $or: [
        { 'variants.id': variantId },
        { 'variants.sku': variantId },
        { id: variantId },
        { _id: variantId.match(/^[0-9a-fA-F]{24}$/) ? variantId : null },
      ],
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product or Variant with identifier '${variantId}' not found.`,
      });
    }

    let previousStock = 0;
    let newStock = 0;
    let adjustedSKU = product.baseSku || product.sku;

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      const vIndex = product.variants.findIndex((v) => v.id === variantId || v.sku === variantId);

      if (vIndex > -1) {
        previousStock = product.variants[vIndex].stock || 0;
        newStock = computeNextStock(previousStock, { stock, adjustment, type, quantity });
        product.variants[vIndex].stock = newStock;
        adjustedSKU = product.variants[vIndex].sku || adjustedSKU;
      } else {
        // Fallback: update first variant or overall stock
        previousStock = product.stockQuantity || 0;
        newStock = computeNextStock(previousStock, { stock, adjustment, type, quantity });
        product.variants[0].stock = newStock;
      }

      product.stockQuantity = product.variants.reduce((sum, v) => sum + (v.stock || 0), 0);
    } else {
      previousStock = product.stockQuantity || 0;
      newStock = computeNextStock(previousStock, { stock, adjustment, type, quantity });
      product.stockQuantity = newStock;
    }

    await product.save();

    // Log the adjustment
    const log = await InventoryLog.create({
      productId: product.id || product._id.toString(),
      productName: product.name,
      variantId,
      sku: adjustedSKU,
      previousStock,
      adjustment: newStock - previousStock,
      newStock,
      reason,
      updatedBy: req.user ? req.user.name : 'Administrator',
    });

    res.status(200).json({
      success: true,
      message: `Stock for '${product.name}' adjusted from ${previousStock} to ${newStock}.`,
      productId: product.id,
      variantId,
      previousStock,
      newStock,
      log,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get stock history audit logs
 * @route   GET /api/inventory/logs
 * @access  Private/Admin
 */
const getInventoryLogs = async (req, res, next) => {
  try {
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 30));
    const query = {};

    if (req.query.productId) {
      query.productId = req.query.productId;
    }

    const logs = await InventoryLog.find(query).sort({ date: -1, createdAt: -1 }).limit(limit);

    res.status(200).json({
      success: true,
      count: logs.length,
      logs,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getInventory,
  getLowStockAlerts,
  updateStock,
  getInventoryLogs,
};
