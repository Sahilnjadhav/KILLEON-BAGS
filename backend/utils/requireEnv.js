/**
 * Read a required environment variable.
 * Throws immediately (fail fast) instead of silently falling back to a
 * hardcoded default, so a missing secret can never go unnoticed in production.
 */
const requireEnv = (name) => {
  const value = process.env[name];
  if (value === undefined || String(value).trim() === '') {
    throw new Error(`Missing required environment variable: ${name}. See .env.example.`);
  }
  return String(value).trim();
};

/**
 * JWT signing secret (server-side only).
 * In production, also rejects obviously weak / placeholder values.
 */
const getJwtSecret = () => {
  const secret = requireEnv('JWT_SECRET');
  if (process.env.NODE_ENV === 'production') {
    if (secret.length < 32 || /replace|change_me|changeme|your_|secret$/i.test(secret)) {
      throw new Error('JWT_SECRET is too weak for production. Use at least 32 random characters.');
    }
  }
  return secret;
};

module.exports = { requireEnv, getJwtSecret };
