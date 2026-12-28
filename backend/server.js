require('dotenv').config({
  path: require('path').resolve(__dirname, '.env')
});
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const mongoose = require('mongoose');
const path = require('path');

const connectDB = require('./config/db');

// Route imports
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const subcategoryRoutes = require('./routes/subcategoryRoutes');
const cartRoutes = require('./routes/cartRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const orderRoutes = require('./routes/orderRoutes');
const customerRoutes = require('./routes/customerRoutes');
const addressRoutes = require('./routes/addressRoutes');
const couponRoutes = require('./routes/couponRoutes');
const offerRoutes = require('./routes/offerRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const adminRoutes = require('./routes/adminRoutes');
const storeRoutes = require('./routes/storeRoutes');
const contentRoutes = require('./routes/contentRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const qrOfferRoutes = require('./routes/qrOfferRoutes');

const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { getJwtSecret } = require('./utils/requireEnv');

const app = express();
const PORT = process.env.PORT || 5000;

// =============================================================================
// 1. SECURITY & LOGGING MIDDLEWARE
// =============================================================================

// Helmet for secure HTTP response headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS Configuration — support customer website, admin panel, and local dev ports
const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:5173',
  process.env.ADMIN_URL || 'http://localhost:5174',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
];

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      callback(null, true);
    } else {
      callback(new Error(`Origin '${origin}' not permitted by CORS policy`));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-guest-id'],
};
app.use(cors(corsOptions));

// HTTP request logger in development
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Body parsers with safe payload limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static image uploads
app.use('/uploads', express.static(path.resolve(__dirname, 'uploads')));

// Global Rate Limiter: Max 500 requests per 15 minutes per IP
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});
app.use('/api', globalLimiter);

// Auth Rate Limiter: Protect login and register against brute-force (30 attempts / 15 mins)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait 15 minutes before trying again.',
  },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/admin/login', authLimiter);

// Coupon validation brute-force protection: 30 attempts / 10 minutes
const couponLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many coupon validation attempts. Please wait 10 minutes.' },
});
app.use('/api/coupons/validate', couponLimiter);
app.use('/api/coupons/claim', couponLimiter);

// =============================================================================
// 2. HEALTH CHECK & API ROUTES
// =============================================================================

/**
 * Health Check Endpoint
 * GET /api/health
 */
app.get('/api/health', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;

  res.status(isDbConnected ? 200 : 503).json({
    status: 'success',
    message: 'KILLEON BAGS API is running smoothly',
    timestamp: new Date().toISOString(),
    database: {
      status: isDbConnected ? 'connected' : 'disconnected',
      host: mongoose.connection.host || 'unknown',
      name: mongoose.connection.name || 'killeon_bags',
    },
    uptime: `${Math.floor(process.uptime())}s`,
    environment: process.env.NODE_ENV || 'development',
  });
});

// Root welcome route
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to KILLEON BAGS Luxury E-Commerce API',
    version: '1.0.0',
    documentation: '/api/health',
  });
});

// Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/subcategories', subcategoryRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/addresses', addressRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/stores', storeRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/upload', uploadRoutes);

// QR scan claim endpoint (public, rate limited)
const qrClaimLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many QR requests. Please try again after 15 minutes.' },
});
app.use('/api/offer', qrClaimLimiter, qrOfferRoutes);
app.use('/api/offers/campaign', qrOfferRoutes);

// =============================================================================
// 3. ERROR HANDLING MIDDLEWARE
// =============================================================================
app.use(notFound);
app.use(errorHandler);

// =============================================================================
// 4. DATABASE INITIALIZATION & SERVER STARTUP
// =============================================================================

/**
 * Start Express only after successful MongoDB connection
 */
const startServer = async (customPort = null) => {
  try {
    // Fail fast if required secrets are missing/weak (never prints their values)
    getJwtSecret();

    console.log('[Server] Connecting to MongoDB...');
    await connectDB();

    const activePort = customPort || process.env.PORT || 5000;

    const server = app.listen(activePort, () => {
      console.log(`\n======================================================`);
      console.log(`  KILLEON BAGS API SERVER RUNNING`);
      console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`  URL:         http://localhost:${activePort}`);
      console.log(`  Health:      http://localhost:${activePort}/api/health`);
      console.log(`======================================================\n`);
    });

    // Handle graceful shutdown
    const handleShutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Gracefully shutting down...`);
      server.close(async () => {
        console.log('[Server] HTTP server closed.');
        if (mongoose.connection.readyState !== 0) {
          await mongoose.connection.close();
          console.log('[Database] MongoDB connection closed.');
        }
        process.exit(0);
      });
    };

    process.on('SIGINT', () => handleShutdown('SIGINT'));
    process.on('SIGTERM', () => handleShutdown('SIGTERM'));

    return server;
  } catch (error) {
    console.error('[Server] Fatal Error: Could not start server because database connection failed:', error.message);
    process.exit(1);
  }
};

// Start the server if file is run directly
if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
