const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('./requireEnv');

/**
 * Generate a signed JWT token for an authenticated user
 * @param {string|object} userId
 * @param {string} role
 * @returns {string} Signed JWT token
 */
const generateToken = (userId, role = 'customer') => {
  const secret = getJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign(
    {
      id: userId,
      role,
    },
    secret,
    {
      expiresIn,
    }
  );
};

module.exports = generateToken;
