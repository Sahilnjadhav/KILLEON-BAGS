// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Format a number as Indian currency (INR).
 * @param {number} amount
 * @returns {string}
 */
export function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format a date string into a human-readable date.
 * @param {string} dateString  ISO date string
 * @param {string} locale
 * @returns {string}
 */
export function formatDate(dateString, locale = 'en-IN') {
  return new Date(dateString).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Truncate a string to a max length.
 * @param {string} str
 * @param {number} maxLen
 * @returns {string}
 */
export function truncate(str, maxLen = 40) {
  if (!str) return '';
  return str.length > maxLen ? str.slice(0, maxLen) + '…' : str;
}

/**
 * Generate initials from a full name (up to 2 characters).
 * @param {string} name
 * @returns {string}
 */
export function getInitials(name) {
  if (!name) return 'A';
  const parts = name.trim().split(/\s+/);
  return parts.slice(0, 2).map(p => p[0]).join('').toUpperCase();
}

/**
 * Clamp a number between min and max.
 * @param {number} val
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

/**
 * Delay helper (for simulating async).
 * @param {number} ms
 * @returns {Promise<void>}
 */
export function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Get percentage of a value against a total.
 * @param {number} value
 * @param {number} total
 * @returns {number}
 */
export function pct(value, total) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

/**
 * Resolve normalized alert status metadata for stock < 3 units.
 * 0 units -> Out of Stock, 1 unit -> Critical Stock, 2 units -> Low Stock.
 */
export function getStockAlertMeta(stock) {
  const qty = Math.max(0, Number(stock) || 0);
  if (qty === 0) {
    return {
      key: 'out-of-stock',
      label: 'Out of Stock',
      badgeClass: 'status-error',
      color: 'var(--color-error)',
      bgColor: 'var(--color-error-bg)',
      level: 'out',
    };
  }
  if (qty === 1) {
    return {
      key: 'critical-stock',
      label: 'Critical Stock',
      badgeClass: 'status-error',
      color: '#c2410c',
      bgColor: '#fff7ed',
      level: 'critical',
    };
  }
  return {
    key: 'low-stock',
    label: 'Low Stock',
    badgeClass: 'status-warning',
    color: 'var(--color-warning)',
    bgColor: 'var(--color-warning-bg)',
    level: 'low',
  };
}

const BACKEND_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

/**
 * Resolve any stored image reference (string URL, relative /uploads path, or { url, secure_url } object)
 * into a safe browser-loadable URL without duplicating backend prefixes.
 */
export function resolveImageUrl(image) {
  if (!image) return '';

  let raw = '';
  if (typeof image === 'string') {
    raw = image.trim();
  } else if (typeof image === 'object') {
    raw = String(image.url || image.secure_url || image.path || '').trim();
  }

  if (!raw || raw === '[object Object]') return '';

  if (/^(https?:\/\/|data:|blob:)/i.test(raw)) {
    return raw;
  }

  const normalizedPath = raw.startsWith('/') ? raw : `/${raw}`;
  return `${BACKEND_ORIGIN}${normalizedPath}`;
}

/**
 * Pick the best display image for an inventory row (variant image first, then parent product image).
 */
export function getInventoryItemImage(product, variant = null) {
  const candidates = [
    variant?.image,
    Array.isArray(variant?.images) ? variant.images[0] : null,
    Array.isArray(product?.images) ? product.images[0] : null,
    Array.isArray(product?.imageUrls) ? product.imageUrls[0] : null,
    product?.image,
  ];

  for (const candidate of candidates) {
    const resolved = resolveImageUrl(candidate);
    if (resolved) return resolved;
  }
  return '';
}
