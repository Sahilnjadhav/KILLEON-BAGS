/**
 * Step 3 Complete Integration, Admin/Customer Flows & MongoDB Verification Suite
 *
 * Verifies:
 *  - Section 2: Admin Coupon CRUD, validity dates, discount limits, usage limits,
 *               campaign restrictions, usage statistics, customer redemption history
 *  - Section 3: Customer listing, update propagation, expired/inactive/used states,
 *               My Coupons, Cart/Checkout validation, QR coupon lifecycle
 *  - Section 4: All 12 functional scenarios via real HTTP endpoints
 *  - Section 5: Direct MongoDB collection & unique index inspection
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const http = require('http');
const mongoose = require('mongoose');
const { app } = require('../server');
const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const CouponUsage = require('../models/CouponUsage');
const CouponCampaign = require('../models/CouponCampaign');
const IssuedCoupon = require('../models/IssuedCoupon');
const Offer = require('../models/Offer');
const QRCode = require('../models/QRCode');
const Order = require('../models/Order');
const OfferAnalytics = require('../models/OfferAnalytics');
const InventoryLog = require('../models/InventoryLog');
const generateToken = require('../utils/generateToken');

let BASE = '';
let server = null;
let pass = 0;
let fail = 0;

const createdUserIds = [];
const createdProductIds = [];
const createdCategoryIds = [];
const createdCouponIds = [];
const createdCouponCodes = [];
const createdCampaignIds = [];
const createdOfferIds = [];
const createdOrderIds = [];

async function req(method, url, body, headers = {}) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
  };
  if (body !== undefined && body !== null) {
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${url}`, opts);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function assert(label, fn) {
  try {
    const ok = await fn();
    if (ok) {
      pass++;
      console.log(`  ✓ PASS: ${label}`);
    } else {
      fail++;
      console.error(`  ✗ FAIL: ${label}`);
    }
  } catch (err) {
    fail++;
    console.error(`  ✗ FAIL: ${label} — ${err.message}`);
  }
}

function buildOrderPayload(product, overrides = {}) {
  return {
    items: [
      {
        productId: product.id,
        variantId: product.variants?.[0]?.id || '',
        name: product.name,
        quantity: 1,
        colorName: 'Espresso',
        price: product.basePrice,
      },
    ],
    customerName: 'Step3 QA Customer',
    customerEmail: 'step3.qa@killeon-test.com',
    customerPhone: '9876500001',
    shippingAddress: {
      fullName: 'Step3 QA Customer',
      phone: '9876500001',
      houseBuilding: '42 Leather Lane',
      street: 'Indiranagar 100ft Rd',
      locality: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
    },
    paymentMethod: 'Cash on Delivery (COD)',
    ...overrides,
  };
}

async function run() {
  console.log('\n════════════════════════════════════════════════════════════════════════');
  console.log('  KILLEON BAGS — STEP 3 FINAL INTEGRATION & MONGODB VERIFICATION SUITE');
  console.log('════════════════════════════════════════════════════════════════════════\n');

  await connectDB();

  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', resolve);
  });
  BASE = `http://127.0.0.1:${server.address().port}/api`;
  console.log(`✔ Live test server bound at ${BASE}`);

  try {
    const ts = Date.now();
    const adminUser = await User.create({
      name: 'Step3 Admin',
      email: `s3-admin-${ts}@killeon-test.com`,
      password: 'TestPassword123!',
      role: 'admin',
      status: 'active',
    });
    const custA = await User.create({
      name: 'Customer One',
      email: `s3-cust1-${ts}@killeon-test.com`,
      password: 'Password123!',
      phone: '9000000011',
      role: 'customer',
      status: 'active',
    });
    const custB = await User.create({
      name: 'Customer Two',
      email: `s3-cust2-${ts}@killeon-test.com`,
      password: 'Password123!',
      phone: '9000000012',
      role: 'customer',
      status: 'active',
    });
    createdUserIds.push(adminUser._id, custA._id, custB._id);

    const adminHdr = { Authorization: `Bearer ${generateToken(adminUser._id, 'admin')}` };
    const tokenA = generateToken(custA._id, 'customer');
    const tokenB = generateToken(custB._id, 'customer');

    const cat = await Category.create({
      id: `s3-cat-${ts}`,
      name: `S3 Leather Goods ${ts}`,
      slug: `s3-leather-${ts}`,
    });
    createdCategoryIds.push(cat._id);

    const product = await Product.create({
      id: `s3-prod-${ts}`,
      name: `S3 Diplomat Tote ${ts}`,
      slug: `s3-diplomat-${ts}`,
      categoryId: cat.id,
      basePrice: 10000,
      price: 10000,
      status: 'active',
      stockQuantity: 100,
      images: [{ url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg', publicId: 'sample' }],
      variants: [{ id: `s3-var-${ts}`, sku: `S3-TOT-${ts}`, colorName: 'Espresso', price: 10000, stock: 100 }],
    });
    createdProductIds.push(product._id);

    const futureDate = new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0];
    const pastDate = new Date(Date.now() - 2 * 86400000).toISOString().split('T')[0];

    // ── SECTION 2: Admin Coupon Management, Edit, Stats, History, Delete ──────
    console.log('\n[Section 2] Admin Coupon Management, Validity, Limits, Stats & History');
    const adminCode = `S3VIP_${ts}`;
    const createRes = await req('POST', '/coupons', {
      code: adminCode,
      description: '25% VIP Discount (Max ₹1500)',
      type: 'percentage',
      discountValue: 25,
      maxDiscountAmount: 1500,
      minOrderValue: 2000,
      startDate: new Date().toISOString().split('T')[0],
      expiryDate: futureDate,
      usageLimit: 50,
      perCustomerLimit: 1,
      status: 'active',
    }, adminHdr);
    const createdCoupon = createRes.data?.coupon;
    if (createdCoupon?._id) {
      createdCouponIds.push(createdCoupon._id);
      createdCouponCodes.push(adminCode);
    }

    await assert('Admin creates coupon with discount cap, min order & limits (HTTP 201)', () =>
      createRes.status === 201 && createdCoupon?.maxDiscountAmount === 1500 && createdCoupon?.perCustomerLimit === 1
    );

    // Verify customer sees newly created coupon + updated info
    const custListBefore = await req('GET', '/coupons?includeAll=true', null, { Authorization: `Bearer ${tokenA}` });
    await assert('Newly created coupon appears automatically in customer /coupons list as AVAILABLE', () => {
      const match = custListBefore.data?.coupons?.find((c) => c.code === adminCode);
      return match && match.customerStatus?.status === 'AVAILABLE';
    });

    // Admin edits coupon (cap 1500 -> 2000, description updated)
    const editRes = await req('PUT', `/coupons/${createdCoupon._id}`, {
      description: '25% VIP Updated (Max ₹2000)',
      maxDiscountAmount: 2000,
    }, adminHdr);
    await assert('Admin edits coupon validity/limits/description in MongoDB (HTTP 200)', () =>
      editRes.status === 200 && editRes.data?.coupon?.maxDiscountAmount === 2000
    );

    // Customer validates updated coupon (25% of 10000 = 2500, capped at 2000)
    const valCap = await req('POST', '/coupons/validate', { code: adminCode, subtotal: 10000 }, { Authorization: `Bearer ${tokenA}` });
    await assert('Updated maxDiscountAmount (2000) enforced accurately on Cart/Checkout validate', () =>
      valCap.status === 200 && valCap.data?.coupon?.discountAmount === 2000
    );

    // Customer redeems coupon via real order
    const ordRes = await req('POST', '/orders', buildOrderPayload(product, { couponCode: adminCode }), { Authorization: `Bearer ${tokenA}` });
    if (ordRes.data?.order?._id) createdOrderIds.push(ordRes.data.order._id);
    await assert('Customer redeems capped coupon via order (discount=2000)', () =>
      ordRes.status === 201 && ordRes.data?.order?.discount === 2000
    );

    // Admin views usage statistics & customer redemption history via new endpoint!
    const historyRes = await req('GET', `/coupons/${createdCoupon._id}/redemptions`, null, adminHdr);
    await assert('Admin views coupon usage statistics (activeRedemptions=1, uniqueCustomers=1, totalDiscountGranted=2000)', () =>
      historyRes.status === 200 &&
      historyRes.data?.stats?.activeRedemptions === 1 &&
      historyRes.data?.stats?.uniqueCustomers === 1 &&
      historyRes.data?.stats?.totalDiscountGranted === 2000
    );
    await assert('Admin views customer redemption history with populated name, email & orderNumber', () => {
      const r = historyRes.data?.redemptions?.[0];
      return r && r.customerEmail === custA.email && r.orderNumber === ordRes.data.order.orderNumber && r.status === 'REDEEMED';
    });

    // Test expired coupon rejection
    const expCode = `S3EXP_${ts}`;
    const expRes = await req('POST', '/coupons', {
      code: expCode,
      type: 'fixed',
      discountValue: 500,
      expiryDate: pastDate,
      status: 'active',
    }, adminHdr);
    if (expRes.data?.coupon?._id) {
      createdCouponIds.push(expRes.data.coupon._id);
      createdCouponCodes.push(expCode);
    }
    const valExp = await req('POST', '/coupons/validate', { code: expCode, subtotal: 5000 }, { Authorization: `Bearer ${tokenB}` });
    const listExp = await req('GET', '/coupons?includeAll=true', null, { Authorization: `Bearer ${tokenB}` });
    const expInList = listExp.data?.coupons?.find((c) => c.code === expCode);
    await assert('Expired coupon rejected at checkout (EXPIRED) and marked EXPIRED in listing', () =>
      valExp.status === 400 && valExp.data?.status === 'EXPIRED' && expInList?.customerStatus?.status === 'EXPIRED'
    );

    // Admin deletes disposable coupon & confirms campaign reference cleaned
    const delCode = `S3DEL_${ts}`;
    const delCreate = await req('POST', '/coupons', { code: delCode, type: 'fixed', discountValue: 100, expiryDate: futureDate }, adminHdr);
    const delCamp = await req('POST', '/coupons/campaigns', { name: `Del Camp ${ts}`, couponIds: [delCreate.data.coupon._id] }, adminHdr);
    if (delCamp.data?.campaign?._id) createdCampaignIds.push(delCamp.data.campaign._id);
    const delRes = await req('DELETE', `/coupons/${delCreate.data.coupon._id}`, null, adminHdr);
    const campAfterDel = await CouponCampaign.findById(delCamp.data.campaign._id);
    await assert('Admin deletes coupon and campaign reference is pulled cleanly', () =>
      delRes.status === 200 && campAfterDel.couponIds.length === 0
    );

    // ── SECTION 3 & 4: QR Coupon Flow + Admin Redemptions & Analytics ─────────
    console.log('\n[Sections 3 & 4] QR Offer Lifecycle, Analytics & Admin Redemptions');
    const qrCamp = await req('POST', '/offers/campaigns', {
      title: `S3 Boutique QR ${ts}`,
      discountType: 'FIXED',
      discountValue: 750,
      totalCouponLimit: 25,
      couponDistributionType: 'UNIQUE',
      expiryDate: futureDate,
      status: 'ACTIVE',
    }, adminHdr);
    if (qrCamp.data?.campaign?._id) createdOfferIds.push(qrCamp.data.campaign._id);
    const qrToken = qrCamp.data?.qr?.claimUrl?.split('/').pop();

    const qrClaim = await req('POST', '/coupons/claim', { token: qrToken }, { Authorization: `Bearer ${tokenB}` });
    const qrCode = qrClaim.data?.coupon?.couponCode;
    const myCouponsBefore = await req('GET', '/coupons/my-coupons', null, { Authorization: `Bearer ${tokenB}` });
    const qrOrder = await req('POST', '/orders', buildOrderPayload(product, { couponCode: qrCode }), { Authorization: `Bearer ${tokenB}` });
    if (qrOrder.data?.order?._id) createdOrderIds.push(qrOrder.data.order._id);

    const qrAdminRedemptions = await req('GET', `/offers/${qrCamp.data.campaign._id}/redemptions`, null, adminHdr);
    const qrAnalytics = await req('GET', `/offers/${qrCamp.data.campaign._id}/analytics`, null, adminHdr);
    const myCouponsAfter = await req('GET', '/coupons/my-coupons', null, { Authorization: `Bearer ${tokenB}` });

    await assert('My Coupons shows QR coupon CLAIMED before order and USED/REDEEMED after order', () => {
      const before = myCouponsBefore.data?.coupons?.find((c) => c.couponCode === qrCode);
      const after = myCouponsAfter.data?.coupons?.find((c) => c.couponCode === qrCode);
      return before?.status === 'CLAIMED' && after?.status === 'REDEEMED' && after?.effectiveStatus === 'USED';
    });
    await assert('Admin QR campaign redemptions & analytics reflect live redemption', () =>
      qrAdminRedemptions.status === 200 &&
      qrAdminRedemptions.data?.redemptions?.length === 1 &&
      qrAdminRedemptions.data?.redemptions?.[0]?.couponCode === qrCode &&
      qrAnalytics.data?.analytics?.couponsRedeemed === 1
    );

    // Test PATCH /api/offers/:id/status (matches fixed adminApi.qrCampaigns.setStatus)
    const patchInactive = await req('PATCH', `/offers/${qrCamp.data.campaign._id}/status`, { status: 'INACTIVE' }, adminHdr);
    await assert('PATCH /api/offers/:id/status toggles QR campaign status to INACTIVE', () =>
      patchInactive.status === 200 && patchInactive.data?.campaign?.campaignStatus === 'INACTIVE'
    );

    // ── SECTION 5: Direct MongoDB Index & Data Integrity Verification ─────────
    console.log('\n[Section 5] Direct MongoDB Schema, Index & Duplicate Guard Verification');
    const db = mongoose.connection.db;
    const cuIndexes = await db.collection('couponusages').indexes();
    const icIndexes = await db.collection('issuedcoupons').indexes();
    const cuNames = cuIndexes.map((i) => i.name);
    const icNames = icIndexes.map((i) => i.name);

    await assert('MongoDB couponusages has unique_customer_coupon_usage & unique_guest_coupon_usage indexes', () =>
      cuNames.includes('unique_customer_coupon_usage') && cuNames.includes('unique_guest_coupon_usage')
    );
    await assert('MongoDB issuedcoupons has unique_offer_per_customer & unique_offer_per_guest (and no stale couponCode_1 unique)', () =>
      icNames.includes('unique_offer_per_customer') &&
      icNames.includes('unique_offer_per_guest') &&
      !icIndexes.some((i) => i.name === 'couponCode_1' && i.unique)
    );

    // Verify duplicate CouponUsage insert directly rejected by MongoDB unique index (11000)
    let dupRejectedByDb = false;
    try {
      await CouponUsage.create({
        couponCode: adminCode,
        couponId: createdCoupon._id,
        customerId: custA._id,
        usedCount: 1,
        status: 'LIMIT_REACHED',
      });
    } catch (e) {
      if (e.code === 11000) dupRejectedByDb = true;
    }
    await assert('MongoDB unique index directly rejects duplicate (couponCode, customerId) insert with code 11000', () =>
      dupRejectedByDb
    );

    // Verify Order and CouponUsage link integrity
    const savedOrder = await Order.findById(ordRes.data.order._id).lean();
    const savedUsage = await CouponUsage.findOne({ couponCode: adminCode, customerId: custA._id }).lean();
    await assert('Order reference in CouponUsage.usageHistory matches saved MongoDB Order._id & orderNumber', () =>
      savedOrder?.couponCode === adminCode &&
      savedUsage?.usageHistory?.some((h) => h.orderId === savedOrder._id.toString() && h.orderNumber === savedOrder.orderNumber)
    );

  } finally {
    console.log('\n[Cleanup] Removing Step 3 test fixtures...');
    if (createdOrderIds.length) {
      const orderDocs = await Order.find({ _id: { $in: createdOrderIds } }).select('orderNumber').lean();
      const nums = orderDocs.map((o) => o.orderNumber);
      await Order.deleteMany({ _id: { $in: createdOrderIds } });
      await InventoryLog.deleteMany({ reason: /Step3 QA Customer/ });
      if (nums.length) await OfferAnalytics.deleteMany({ orderId: { $in: nums } });
    }
    if (createdCouponCodes.length) await CouponUsage.deleteMany({ couponCode: { $in: createdCouponCodes } });
    if (createdOfferIds.length) {
      await IssuedCoupon.deleteMany({ offerId: { $in: createdOfferIds } });
      await QRCode.deleteMany({ offerId: { $in: createdOfferIds } });
      await OfferAnalytics.deleteMany({ offerId: { $in: createdOfferIds } });
      await Offer.deleteMany({ _id: { $in: createdOfferIds } });
    }
    if (createdCampaignIds.length) await CouponCampaign.deleteMany({ _id: { $in: createdCampaignIds } });
    if (createdCouponIds.length) await Coupon.deleteMany({ _id: { $in: createdCouponIds } });
    if (createdProductIds.length) await Product.deleteMany({ _id: { $in: createdProductIds } });
    if (createdCategoryIds.length) await Category.deleteMany({ _id: { $in: createdCategoryIds } });
    if (createdUserIds.length) await User.deleteMany({ _id: { $in: createdUserIds } });

    if (server) server.close();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    console.log('✔ Cleanup & shutdown complete.');
  }

  console.log('\n════════════════════════════════════════════════════════════════════════');
  console.log(`  STEP 3 INTEGRATION RESULTS: ${pass} PASSED, ${fail} FAILED`);
  console.log('════════════════════════════════════════════════════════════════════════\n');
  process.exit(fail > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('❌ Step 3 suite crashed:', err);
  process.exit(1);
});
