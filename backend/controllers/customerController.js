const User = require('../models/User');
const Order = require('../models/Order');

/**
 * @desc    Get all customers with aggregate order counts and lifetime spend
 * @route   GET /api/customers
 * @access  Private/Admin
 */
const getCustomers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = { role: 'customer' };

    if (req.query.status) {
      query.status = req.query.status;
    }

    if (req.query.search || req.query.q) {
      const searchPattern = new RegExp((req.query.search || req.query.q).trim(), 'i');
      query.$or = [{ name: searchPattern }, { email: searchPattern }, { phone: searchPattern }];
    }

    const total = await User.countDocuments(query);
    const users = await User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit);

    // Compute metrics for each customer from real Orders
    const customerIds = users.map((u) => u._id);
    const customerEmails = users.map((u) => u.email.toLowerCase());

    const orderStats = await Order.aggregate([
      {
        $match: {
          $or: [
            { userId: { $in: customerIds } },
            { customerEmail: { $in: customerEmails } },
          ],
          orderStatus: { $ne: 'cancelled' },
        },
      },
      {
        $group: {
          _id: '$customerEmail',
          orderCount: { $sum: 1 },
          totalSpent: { $sum: '$total' },
          lastOrderDate: { $max: '$date' },
        },
      },
    ]);

    const statsMap = orderStats.reduce((acc, curr) => {
      acc[curr._id.toLowerCase()] = curr;
      return acc;
    }, {});

    const enrichedCustomers = users.map((user) => {
      const stats = statsMap[user.email.toLowerCase()] || { orderCount: 0, totalSpent: 0, lastOrderDate: null };
      return {
        id: user._id,
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        joinedAt: user.createdAt,
        createdAt: user.createdAt,
        savedAddresses: user.savedAddresses,
        address: user.savedAddresses && user.savedAddresses[0] ? user.savedAddresses[0] : null,
        notes: user.notes,
        orderCount: stats.orderCount,
        totalSpent: stats.totalSpent,
        lastOrderDate: stats.lastOrderDate,
      };
    });

    res.status(200).json({
      success: true,
      count: enrichedCustomers.length,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      customers: enrichedCustomers,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single customer profile with orders and stats
 * @route   GET /api/customers/:id
 * @access  Private/Admin
 */
const getCustomerById = async (req, res, next) => {
  try {
    const { id } = req.params;

    let user = await User.findById(id);
    if (!user) {
      user = await User.findOne({ email: id.toLowerCase() });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: `Customer '${id}' not found.`,
      });
    }

    const orders = await Order.find({
      $or: [{ userId: user._id }, { customerEmail: user.email.toLowerCase() }],
    }).sort({ date: -1 });

    const totalSpent = orders
      .filter((o) => o.orderStatus !== 'cancelled')
      .reduce((sum, o) => sum + (o.total || 0), 0);

    res.status(200).json({
      success: true,
      customer: {
        id: user._id,
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        joinedAt: user.createdAt,
        notes: user.notes,
        savedAddresses: user.savedAddresses,
        orderCount: orders.length,
        totalSpent,
        orders,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update customer details / notes / status (Admin)
 * @route   PUT /api/customers/:id
 * @access  Private/Admin
 */
const updateCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, phone, status, notes, savedAddresses } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: `Customer '${id}' not found.`,
      });
    }

    if (name) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (status) user.status = status;
    if (notes !== undefined) user.notes = notes;
    if (Array.isArray(savedAddresses)) user.savedAddresses = savedAddresses;

    await user.save();

    res.status(200).json({
      success: true,
      message: `Customer profile '${user.name}' updated successfully.`,
      customer: {
        id: user._id,
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        status: user.status,
        notes: user.notes,
        savedAddresses: user.savedAddresses,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete customer record (Admin)
 * @route   DELETE /api/customers/:id
 * @access  Private/Admin
 */
const deleteCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: `Customer '${id}' not found.`,
      });
    }

    if (user.role === 'admin' || user.role === 'superadmin') {
      return res.status(400).json({
        success: false,
        message: 'Administrator accounts cannot be deleted through customer management.',
      });
    }

    // Check if customer has any orders
    const orderCount = await Order.countDocuments({
      $or: [{ userId: user._id }, { customerEmail: user.email.toLowerCase() }],
    });

    if (orderCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete customer with recorded orders to preserve financial audit consistency.',
      });
    }

    // Delete user and associated addresses
    const Address = require('../models/Address');
    await Address.deleteMany({ userId: user._id });
    await User.deleteOne({ _id: user._id });

    res.status(200).json({
      success: true,
      message: `Customer '${user.name}' deleted successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};
