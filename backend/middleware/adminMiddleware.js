/**
 * Restrict access to administrators and superadmins
 * Must be used after protect middleware
 */
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }

  if (
    req.user.role !== 'admin' &&
    req.user.role !== 'superadmin'
  ) {
    return res.status(403).json({
      success: false,
      message: 'Administrative privileges required.',
    });
  }

  next();
};
/**
 * Restrict access strictly to superadmins
 */
const requireSuperadmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'superadmin') {
    return res.status(403).json({
      success: false,
      message: 'Access forbidden: Superadmin privileges required.',
    });
  }

  next();
};

module.exports = { requireAdmin, requireSuperadmin };
