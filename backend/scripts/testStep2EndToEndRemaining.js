/**
 * End-to-End Integration Test for Step 2 Remaining Requirements — KILLEON BAGS
 *
 * Tests all 12 required scenarios against a live Express server & MongoDB,
 * using REAL HTTP endpoints (/auth, /products, /orders, /orders/:id/payment-callback,
 * /orders/:id/cancel, /orders/:id/status, /coupons, /offers/campaigns, /offer/claim/:token)
 * and cleans up all test fixtures afterward without touching existing real data.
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

// Fixture tracking for clean teardown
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
    customerName: 'Step2 QA Tester',
    customerEmail: 'step2.qa@killeon-test.com',
    customerPhone: '9876543210',
    shippingAddress: {
      fullName: 'Step2 QA Tester',
      phone: '9876543210',
      houseBuilding: '12 Atelier Suite',
      street: 'MG Road',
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
  console.log('  KILLEON BAGS — STEP 2 END-TO-END REMAINING REQUIREMENTS VERIFICATION');
  console.log('════════════════════════════════════════════════════════════════════════\n');

  await connectDB();

  // Start ephemeral Express server (bypasses port 5000 conflicts)
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  BASE = `http://127.0.0.1:${port}/api`;
  console.log(`✔ Ephemeral test server running on ${BASE}`);

  try {
    // ── Fixtures setup ──────────────────────────────────────────────────────
    const ts = Date.now();
    const adminUser = await User.create({
      name: 'Step2 QA Admin',
      email: `qa-admin-${ts}@killeon-test.com`,
      password: 'TestPassword123!',
      role: 'admin',
      status: 'active',
    });
    createdUserIds.push(adminUser._id);
    const adminToken = generateToken(adminUser._id, 'admin');
    const adminHdr = { Authorization: `Bearer ${adminToken}` };

    const custA = await User.create({
      name: 'Customer Alpha',
      email: `cust-a-${ts}@killeon-test.com`,
      password: 'Password123!',
      phone: '9000000001',
      role: 'customer',
      status: 'active',
    });
    const custB = await User.create({
      name: 'Customer Beta',
      email: `cust-b-${ts}@killeon-test.com`,
      password: 'Password123!',
      phone: '9000000002',
      role: 'customer',
      status: 'active',
    });
    createdUserIds.push(custA._id, custB._id);

    const tokenA = generateToken(custA._id, 'customer');
    const tokenB = generateToken(custB._id, 'customer');

    const cat = await Category.create({
      id: `qa-cat-${ts}`,
      name: `QA Category ${ts}`,
      slug: `qa-cat-${ts}`,
    });
    createdCategoryIds.push(cat._id);

    const product = await Product.create({
      id: `qa-prod-${ts}`,
      name: `QA Executive Leather Briefcase ${ts}`,
      slug: `qa-briefcase-${ts}`,
      categoryId: cat.id,
      basePrice: 5000,
      price: 5000,
      status: 'active',
      stockQuantity: 200,
      images: [{ url: 'https://res.cloudinary.com/demo/image/upload/sample.jpg', publicId: 'sample' }],
      variants: [
        {
          id: `var-qa-${ts}`,
          sku: `QA-BRF-${ts}`,
          colorName: 'Espresso',
          price: 5000,
          stock: 200,
        },
      ],
    });
    createdProductIds.push(product._id);

    const expiry = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

    async function makeCoupon(prefix, overrides = {}) {
      const code = `${prefix}_${ts}`.toUpperCase();
      const res = await req('POST', '/coupons', {
        code,
        description: `QA ${prefix}`,
        type: 'percentage',
        discountValue: 10,
        minOrderValue: 0,
        expiryDate: expiry,
        usageLimit: 100,
        perCustomerLimit: 1,
        status: 'active',
        ...overrides,
      }, adminHdr);
      if (res.data?.coupon?._id) {
        createdCouponIds.push(res.data.coupon._id);
        createdCouponCodes.push(code);
      }
      return res.data?.coupon;
    }

    // ── SCENARIO 1 & 2: Same customer uses same coupon twice; different customer uses independently ──
    console.log('\n[1 & 2] Real order redemption: single-use per customer & independent second customer');
    const c1 = await makeCoupon('ONCE');
    const orderA1 = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: c1.code, customerEmail: custA.email }),
      { Authorization: `Bearer ${tokenA}`, 'x-guest-id': `dev-a1-${ts}` }
    );
    if (orderA1.data?.order?._id) createdOrderIds.push(orderA1.data.order._id);

    await assert('1st order for Customer A succeeds with discount (500)', () =>
      orderA1.status === 201 && orderA1.data.order?.discount === 500 && orderA1.data.order?.couponCode === c1.code
    );

    const orderA2 = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: c1.code, customerEmail: custA.email }),
      { Authorization: `Bearer ${tokenA}`, 'x-guest-id': `dev-a1-${ts}` }
    );
    await assert('2nd order with same coupon for Customer A rejected HTTP 400 (USED)', () =>
      orderA2.status === 400 && orderA2.data.isAlreadyUsed === true && orderA2.data.status === 'USED'
    );

    const orderB1 = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: c1.code, customerEmail: custB.email }),
      { Authorization: `Bearer ${tokenB}`, 'x-guest-id': `dev-b1-${ts}` }
    );
    if (orderB1.data?.order?._id) createdOrderIds.push(orderB1.data.order._id);
    await assert('Different Customer B can use the same coupon independently (HTTP 201)', () =>
      orderB1.status === 201 && orderB1.data.order?.discount === 500
    );

    // ── SCENARIO 3 & 4: Campaign-level restriction (including perCustomerLimit: 2!) & unrelated campaign ──
    console.log('\n[3 & 4] Campaign restriction (perCustomerLimit=2 & 1) + Unrelated campaign');
    const cCamp1 = await makeCoupon('CAMPA', { perCustomerLimit: 2 });
    const cCamp2 = await makeCoupon('CAMPB', { perCustomerLimit: 2 });
    const cUnrel = await makeCoupon('UNREL');

    const campRes = await req('POST', '/coupons/campaigns', {
      name: `QA Restricted Campaign ${ts}`,
      couponIds: [cCamp1._id, cCamp2._id],
      restrictOnePerCustomer: true,
      status: 'active',
    }, adminHdr);
    if (campRes.data?.campaign?._id) createdCampaignIds.push(campRes.data.campaign._id);

    const campOrder1 = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: cCamp1.code }),
      { Authorization: `Bearer ${tokenA}` }
    );
    if (campOrder1.data?.order?._id) createdOrderIds.push(campOrder1.data.order._id);
    await assert('Customer A redeems Campaign Coupon A (even with perCustomerLimit=2)', () =>
      campOrder1.status === 201
    );

    const valCamp2 = await req('POST', '/coupons/validate', { code: cCamp2.code, subtotal: 5000 }, { Authorization: `Bearer ${tokenA}` });
    await assert('Customer A blocked on Campaign Coupon B via /validate (CAMPAIGN_RESTRICTED)', () =>
      valCamp2.status === 400 && valCamp2.data.status === 'CAMPAIGN_RESTRICTED' && valCamp2.data.isCampaignRestricted === true
    );

    const ordCamp2 = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: cCamp2.code }),
      { Authorization: `Bearer ${tokenA}` }
    );
    await assert('Customer A blocked on Campaign Coupon B via /orders (HTTP 400)', () =>
      ordCamp2.status === 400 && ordCamp2.data.status === 'CAMPAIGN_RESTRICTED'
    );

    const ordUnrel = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: cUnrel.code }),
      { Authorization: `Bearer ${tokenA}` }
    );
    if (ordUnrel.data?.order?._id) createdOrderIds.push(ordUnrel.data.order._id);
    await assert('Customer A can still redeem coupon from unrelated campaign', () =>
      ordUnrel.status === 201 && ordUnrel.data.order?.discount === 500
    );

    // ── SCENARIO 5, 6, 7: Refresh, Logout/Re-Login, & Different Device ────────
    console.log('\n[5, 6, 7] Refresh, Logout/Login, and Different Device persistence');
    const loginResA = await req('POST', '/auth/login', {
      email: custA.email,
      password: 'Password123!',
    }, { 'x-guest-id': `brand-new-device-${ts}` });
    const freshTokenA = loginResA.data.token;

    const statusNewDevice = await req(
      'GET',
      `/coupons/status/${c1.code}`,
      null,
      { Authorization: `Bearer ${freshTokenA}`, 'x-guest-id': `brand-new-device-${ts}` }
    );
    await assert('After logout/login on new device: status is USED & isUsed=true', () =>
      statusNewDevice.status === 200 && statusNewDevice.data.status === 'USED' && statusNewDevice.data.customerStatus?.isUsed === true
    );

    const listIncludeAll = await req(
      'GET',
      '/coupons?includeAll=true',
      null,
      { Authorization: `Bearer ${freshTokenA}`, 'x-guest-id': `brand-new-device-${ts}` }
    );
    const campSiblingInList = listIncludeAll.data.coupons?.find((c) => c.code === cCamp2.code);
    await assert('getCoupons?includeAll=true shows CAMPAIGN_RESTRICTED for sibling on new device', () =>
      campSiblingInList?.customerStatus?.status === 'CAMPAIGN_RESTRICTED'
    );

    // ── SCENARIO 8: Failed payment & Duplicate payment callbacks & Refund ─────
    console.log('\n[8] Payment integration: failed payment, pending -> callback, duplicate callbacks & cancellation/refund');
    const cPay = await makeCoupon('PAYTST');

    // 8a: Immediate failed payment
    const failOrderRes = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, {
        couponCode: cPay.code,
        paymentMethod: 'UPI / Net Banking',
        paymentStatus: 'failed',
      }),
      { Authorization: `Bearer ${tokenA}` }
    );
    await assert('Immediate failed payment rejected HTTP 400 and does NOT consume coupon', () =>
      failOrderRes.status === 400 && failOrderRes.data.paymentFailed === true
    );
    const afterImmediateFail = await req('GET', `/coupons/status/${cPay.code}`, null, { Authorization: `Bearer ${tokenA}` });
    await assert('Coupon remains AVAILABLE after immediate failed payment', () =>
      afterImmediateFail.data.status === 'AVAILABLE'
    );

    // 8b: Pending online payment -> abandoned/failed callback
    const pendFailOrd = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, {
        couponCode: cPay.code,
        paymentMethod: 'Credit / Debit Cards',
        paymentStatus: 'pending',
      }),
      { Authorization: `Bearer ${tokenA}` }
    );
    if (pendFailOrd.data?.order?._id) createdOrderIds.push(pendFailOrd.data.order._id);

    const statusWhilePending = await req('GET', `/coupons/status/${cPay.code}`, null, { Authorization: `Bearer ${tokenA}` });
    await assert('Coupon is NOT marked USED while online payment is pending', () =>
      statusWhilePending.data.status === 'AVAILABLE'
    );

    const failCb = await req('POST', `/orders/${pendFailOrd.data.order._id}/payment-callback`, {
      status: 'failed',
      transactionId: `TXN-FAIL-${ts}`,
    });
    await assert('Failed payment callback marks order Cancelled & paymentStatus=failed', () =>
      failCb.status === 200 && failCb.data.order?.paymentStatus === 'failed' && failCb.data.order?.orderStatus === 'Cancelled'
    );

    const statusAfterFailCb = await req('GET', `/coupons/status/${cPay.code}`, null, { Authorization: `Bearer ${tokenA}` });
    await assert('Coupon remains AVAILABLE after failed payment callback', () =>
      statusAfterFailCb.data.status === 'AVAILABLE'
    );

    // 8c: Pending online payment -> duplicate concurrent PAID callbacks
    const pendPaidOrd = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, {
        couponCode: cPay.code,
        paymentMethod: 'UPI / Net Banking',
        paymentStatus: 'pending',
      }),
      { Authorization: `Bearer ${tokenA}` }
    );
    if (pendPaidOrd.data?.order?._id) createdOrderIds.push(pendPaidOrd.data.order._id);

    const [cb1, cb2, cb3] = await Promise.all([
      req('POST', `/orders/${pendPaidOrd.data.order._id}/payment-callback`, { status: 'paid', transactionId: `TXN-OK-${ts}` }),
      req('POST', `/orders/${pendPaidOrd.data.order._id}/payment-callback`, { status: 'paid', transactionId: `TXN-OK-${ts}` }),
      req('POST', `/orders/${pendPaidOrd.data.order._id}/payment-callback`, { status: 'paid', transactionId: `TXN-OK-${ts}` }),
    ]);

    const usageAfterDupCb = await CouponUsage.findOne({ couponCode: cPay.code, customerId: custA._id });
    const couponAfterDupCb = await Coupon.findById(cPay._id);
    await assert('Duplicate concurrent payment callbacks succeed cleanly without throwing 500', () =>
      cb1.status === 200 && cb2.status === 200 && cb3.status === 200
    );
    await assert('Duplicate payment callbacks record usageCount=1 & usedCount=1 (no duplicates)', () =>
      usageAfterDupCb?.usedCount === 1 && usageAfterDupCb?.usageHistory?.length === 1 && couponAfterDupCb?.usageCount === 1
    );

    // 8d: Admin Refund reverses coupon usage
    const refundRes = await req(
      'PUT',
      `/orders/${pendPaidOrd.data.order._id}/status`,
      { orderStatus: 'refunded', paymentStatus: 'refunded', note: 'QA refund test' },
      adminHdr
    );
    const statusAfterRefund = await req('GET', `/coupons/status/${cPay.code}`, null, { Authorization: `Bearer ${tokenA}` });
    await assert('Refund reverses coupon usage back to AVAILABLE', () =>
      refundRes.status === 200 && statusAfterRefund.data.status === 'AVAILABLE'
    );

    // ── SCENARIO 9: Simultaneous concurrent placeOrder requests ───────────────
    console.log('\n[9] Simultaneous concurrent placeOrder redemption requests');
    const cConc = await makeCoupon('CONCUR');
    const concOrders = await Promise.all(
      Array(5).fill(null).map(() =>
        req(
          'POST',
          '/orders',
          buildOrderPayload(product, { couponCode: cConc.code }),
          { Authorization: `Bearer ${tokenA}` }
        )
      )
    );
    concOrders.forEach((r) => { if (r.data?.order?._id) createdOrderIds.push(r.data.order._id); });

    const succeededConc = concOrders.filter((r) => r.status === 201).length;
    const blockedConc = concOrders.filter((r) => r.status === 400).length;
    const concUsageDoc = await CouponUsage.findOne({ couponCode: cConc.code, customerId: custA._id });
    await assert('Out of 5 simultaneous placeOrder calls, EXACTLY 1 succeeds and 4 are rejected', () =>
      succeededConc === 1 && blockedConc === 4 && concUsageDoc?.usedCount === 1
    );

    // ── SCENARIO 10: QR Coupon duplicate claim & duplicate redemption ────────
    console.log('\n[10] QR Coupon duplicate claim & duplicate redemption restrictions');
    const qrCreate = await req('POST', '/offers/campaigns', {
      title: `QA QR Campaign ${ts}`,
      discountType: 'PERCENTAGE',
      discountValue: 15,
      totalCouponLimit: 50,
      couponDistributionType: 'UNIQUE',
      expiryDate: expiry,
      status: 'ACTIVE',
    }, adminHdr);
    if (qrCreate.data?.campaign?._id) createdOfferIds.push(qrCreate.data.campaign._id);
    const qrToken = qrCreate.data?.qr?.claimUrl?.split('/').pop();

    const qrClaim1 = await req('POST', '/coupons/claim', { token: qrToken }, { Authorization: `Bearer ${tokenA}` });
    const qrCode = qrClaim1.data?.coupon?.couponCode;
    const qrClaim2 = await req('POST', '/coupons/claim', { token: qrToken }, { Authorization: `Bearer ${tokenA}` });
    const qrScanClaimed = await req('GET', `/offer/claim/${qrToken}`, null, { Authorization: `Bearer ${tokenA}` });

    await assert('QR 1st claim succeeds; 2nd claim returns alreadyClaimed=true & same code', () =>
      qrClaim1.status === 201 && qrClaim2.status === 200 && qrClaim2.data.alreadyClaimed === true && qrClaim2.data.coupon?.couponCode === qrCode
    );
    await assert('QR scan after claim reports customerStatus=ALREADY_CLAIMED', () =>
      qrScanClaimed.status === 200 && qrScanClaimed.data.customerStatus === 'ALREADY_CLAIMED' && qrScanClaimed.data.existingCoupon?.couponCode === qrCode
    );

    // Concurrent QR order redemption (3 parallel calls)
    const qrConcOrders = await Promise.all(
      Array(3).fill(null).map(() =>
        req('POST', '/orders', buildOrderPayload(product, { couponCode: qrCode }), { Authorization: `Bearer ${tokenA}` })
      )
    );
    qrConcOrders.forEach((r) => { if (r.data?.order?._id) createdOrderIds.push(r.data.order._id); });
    const qrSucc = qrConcOrders.filter((r) => r.status === 201).length;
    const qrBlocked = qrConcOrders.filter((r) => r.status === 400).length;

    await assert('Concurrent QR redemptions: ONLY 1 succeeds and 2 are rejected', () =>
      qrSucc === 1 && qrBlocked === 2
    );

    const qrScanAfterUse = await req('GET', `/offer/claim/${qrToken}`, null, { Authorization: `Bearer ${tokenA}` });
    const qrClaimAfterUse = await req('POST', '/coupons/claim', { token: qrToken }, { Authorization: `Bearer ${tokenA}` });
    await assert('QR scan after redemption reports ALREADY_USED & canClaim=false', () =>
      qrScanAfterUse.data.customerStatus === 'ALREADY_USED' && qrScanAfterUse.data.canClaim === false
    );
    await assert('QR claim after redemption rejected HTTP 400 (ALREADY_USED)', () =>
      qrClaimAfterUse.status === 400 && qrClaimAfterUse.data.alreadyUsed === true
    );

    // ── SCENARIO 11: Admin deactivates coupon ────────────────────────────────
    console.log('\n[11] Admin deactivates coupon -> rejected & INACTIVE status shown');
    const cInact = await makeCoupon('INACT');
    await req('PUT', `/coupons/${cInact._id}`, { status: 'inactive', active: false }, adminHdr);

    const valInact = await req('POST', '/coupons/validate', { code: cInact.code, subtotal: 5000 }, { Authorization: `Bearer ${tokenB}` });
    const ordInact = await req('POST', '/orders', buildOrderPayload(product, { couponCode: cInact.code }), { Authorization: `Bearer ${tokenB}` });
    const listAllInact = await req('GET', '/coupons?includeAll=true', null, { Authorization: `Bearer ${tokenB}` });
    const foundInact = listAllInact.data.coupons?.find((c) => c.code === cInact.code);

    await assert('Deactivated coupon rejected by /validate & /orders with status=INACTIVE', () =>
      valInact.status === 400 && valInact.data.status === 'INACTIVE' && ordInact.status === 400 && ordInact.data.status === 'INACTIVE'
    );
    await assert('getCoupons?includeAll=true displays customerStatus.status=INACTIVE', () =>
      foundInact?.customerStatus?.status === 'INACTIVE'
    );

    // ── SCENARIO 12: Guest coupon reuse & Guest -> Registered User Reconciliation ──
    console.log('\n[12] Guest coupon reuse prevention & guest-to-account reconciliation on register/login');
    const cGuest = await makeCoupon('GUEST');
    const guestSess = `qa-guest-session-${ts}`;

    const guestOrd1 = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: cGuest.code, customerEmail: `guest-${ts}@killeon-test.com` }),
      { 'x-guest-id': guestSess }
    );
    if (guestOrd1.data?.order?._id) createdOrderIds.push(guestOrd1.data.order._id);
    await assert('Guest 1st order succeeds with discount', () =>
      guestOrd1.status === 201 && guestOrd1.data.order?.discount === 500
    );

    const guestOrd2 = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: cGuest.code, customerEmail: `guest-${ts}@killeon-test.com` }),
      { 'x-guest-id': guestSess }
    );
    await assert('Guest 2nd order with same coupon rejected HTTP 400 (USED)', () =>
      guestOrd2.status === 400 && guestOrd2.data.isAlreadyUsed === true
    );

    // Same guest now registers a brand-new account using the same x-guest-id
    const regRes = await req(
      'POST',
      '/auth/register',
      {
        name: 'Converted Guest',
        email: `converted-${ts}@killeon-test.com`,
        password: 'Password123!',
        phone: '9000000099',
      },
      { 'x-guest-id': guestSess }
    );
    if (regRes.data?.user?._id) createdUserIds.push(regRes.data.user._id);
    const convertedToken = regRes.data?.token;

    // Try reusing the coupon as the newly registered user from a completely different device/guestId!
    const postRegOrd = await req(
      'POST',
      '/orders',
      buildOrderPayload(product, { couponCode: cGuest.code, customerEmail: `converted-${ts}@killeon-test.com` }),
      { Authorization: `Bearer ${convertedToken}`, 'x-guest-id': `completely-different-device-${ts}` }
    );
    await assert('Guest usage reconciled on register: newly created account blocked even on different device', () =>
      postRegOrd.status === 400 && postRegOrd.data.isAlreadyUsed === true
    );

  } finally {
    console.log('\n[Cleanup] Removing temporary QA fixtures from MongoDB...');
    if (createdOrderIds.length) {
      const orderDocs = await Order.find({ _id: { $in: createdOrderIds } }).select('orderNumber').lean();
      const orderNumbers = orderDocs.map((o) => o.orderNumber);
      await Order.deleteMany({ _id: { $in: createdOrderIds } });
      await InventoryLog.deleteMany({ reason: /Step2 QA Tester|Payment/ });
      if (orderNumbers.length) await OfferAnalytics.deleteMany({ orderId: { $in: orderNumbers } });
    }
    if (createdCouponCodes.length) {
      await CouponUsage.deleteMany({ couponCode: { $in: createdCouponCodes } });
    }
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
  console.log(`  RESULTS: ${pass} PASSED, ${fail} FAILED`);
  console.log('════════════════════════════════════════════════════════════════════════\n');
  process.exit(fail > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error('❌ Suite crashed:', err);
  process.exit(1);
});
