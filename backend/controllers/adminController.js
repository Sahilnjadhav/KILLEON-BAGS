const Product = require('../models/Product');
const Category = require('../models/Category');
const Order = require('../models/Order');
const User = require('../models/User');
const Offer = require('../models/Offer');
const InventoryLog = require('../models/InventoryLog');

/**
 * @desc    Get real-time consolidated executive analytics & dashboard metrics from MongoDB
 * @route   GET /api/admin/dashboard
 * @access  Private/Admin
 */
const getDashboardMetrics = async (req, res, next) => {
  try {
    // 1. Total counts
    const totalProducts = await Product.countDocuments();
    const totalCategories = await Category.countDocuments();
    const totalOrders = await Order.countDocuments();
    const totalCustomers = await User.countDocuments({ role: 'customer' });
    const activeOffers = await Offer.countDocuments({ status: 'active' });

    // 2. Pending orders count
    const pendingOrders = await Order.countDocuments({
      $or: [{ orderStatus: 'pending' }, { orderStatus: 'Placed' }, { orderStatus: 'Confirmed' }],
    });

    // 3. Low stock count (variants or products with stock < 3)
    const lowStockThreshold = 3;
    const allProducts = await Product.find({ status: 'active' });
    let lowStockProducts = 0;
    allProducts.forEach((p) => {
      if (Array.isArray(p.variants) && p.variants.length > 0) {
        lowStockProducts += p.variants.filter((v) => (Number(v.stock) || 0) < lowStockThreshold).length;
      } else if ((Number(p.stockQuantity) || 0) < lowStockThreshold) {
        lowStockProducts++;
      }
    });

    // 4. Completed Revenue:
    // Exclude cancelled and unpaid orders from completed revenue calculations!
    const revenueAgg = await Order.aggregate([
      {
        $match: {
          orderStatus: { $ne: 'cancelled' },
          paymentStatus: { $in: ['paid', 'Paid'] },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$total' },
        },
      },
    ]);
    const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].totalRevenue : 0;

    // 5. Recent Orders (latest 10)
    const recentOrders = await Order.find()
      .sort({ date: -1, createdAt: -1 })
      .limit(10)
      .select('orderNumber id customerName customerEmail total orderStatus paymentStatus date items');

    // 6. Recent Activities (from InventoryLog and latest orders)
    const recentLogs = await InventoryLog.find().sort({ date: -1, createdAt: -1 }).limit(10);
    const recentActivities = recentLogs.map((log) => ({
      id: log.id || log._id.toString(),
      type: 'inventory',
      title: `${log.productName}: Stock ${log.adjustment > 0 ? '+' : ''}${log.adjustment}`,
      description: log.reason,
      user: log.updatedBy,
      timestamp: log.date || log.createdAt,
    }));

    // 7. Sales & Revenue chart (Grouped by Date over the last 14 days or monthly)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const salesTrends = await Order.aggregate([
      {
        $match: {
          date: { $gte: thirtyDaysAgo },
          orderStatus: { $ne: 'cancelled' },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          ordersCount: { $sum: 1 },
          revenue: {
            $sum: {
              $cond: [{ $in: ['$paymentStatus', ['paid', 'Paid']] }, '$total', 0],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // 8. Order Status Distribution Breakdown
    const statusDistribution = await Order.aggregate([
      {
        $group: {
          _id: { $toLower: '$orderStatus' },
          count: { $sum: 1 },
        },
      },
    ]);

    const orderStatusMap = statusDistribution.reduce((acc, curr) => {
      acc[curr._id] = curr.count;
      return acc;
    }, {});

    // 9. Bestselling Products
    const bestsellersAgg = await Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          productName: { $first: '$items.productName' },
          totalUnitsSold: { $sum: '$items.quantity' },
          totalRevenue: { $sum: { $multiply: ['$items.purchasePrice', '$items.quantity'] } },
        },
      },
      { $sort: { totalUnitsSold: -1 } },
      { $limit: 6 },
    ]);

    res.status(200).json({
      success: true,
      metrics: {
        totalRevenue,
        totalOrders,
        totalCustomers,
        totalProducts,
        totalCategories,
        pendingOrders,
        lowStockProducts,
        activeOffers,
      },
      orderStatusCounts: {
        pending: orderStatusMap['pending'] || orderStatusMap['placed'] || 0,
        confirmed: orderStatusMap['confirmed'] || 0,
        processing: orderStatusMap['processing'] || 0,
        shipped: orderStatusMap['shipped'] || 0,
        delivered: orderStatusMap['delivered'] || 0,
        cancelled: orderStatusMap['cancelled'] || 0,
      },
      salesChart: salesTrends.map((s) => ({
        date: s._id,
        orders: s.ordersCount,
        revenue: s.revenue,
      })),
      recentOrders,
      recentActivities,
      bestsellingProducts: bestsellersAgg,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardMetrics,
};
