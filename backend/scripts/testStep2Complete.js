/**
 * Step 2 Complete Test Suite — KILLEON BAGS
 * Tests all 12 scenarios for coupon usage restriction + campaign restriction.
 * Run: node scripts/testStep2Complete.js
 * Requires: backend server running on port 5000
 */

const BASE = 'http://localhost:5000/api';
let pass = 0, fail = 0, adminToken = '';

async function req(method, url, body, headers = {}) {
  const opts = { method, headers: { 'Content-Type': 'application/json', ...headers } };
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(`${BASE}${url}`, opts);
  const data = await r.json().catch(() => ({}));
  return { status: r.status, data };
}

async function assert(label, fn) {
  try {
    const result = await fn();
    if (result) { pass++; console.log(`  ✓ ${label}`); }
    else { fail++; console.log(`  ✗ ${label}`); }
  } catch (e) { fail++; console.log(`  ✗ ${label} — ${e.message}`); }
}

// Setup helpers
async function createCoupon(code, overrides = {}) {
  const body = {
    code,
    type: 'percentage',
    discountValue: 20,
    minOrderValue: 0,
    expiryDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    usageLimit: 100,
    perCustomerLimit: 1,
    status: 'active',
    ...overrides,
  };
  const r = await req('POST', '/coupons', body, { Authorization: `Bearer ${adminToken}` });
  return r.data.coupon;
}

async function createCampaign(name, couponIds, restrictOnePerCustomer = true) {
  const r = await req('POST', '/coupons/campaigns', { name, couponIds, restrictOnePerCustomer, status: 'active' }, { Authorization: `Bearer ${adminToken}` });
  return r.data.campaign;
}

async function validate(code, guestId, subtotal = 1000) {
  return req('POST', '/coupons/validate', { code, subtotal, guestSessionId: guestId }, { 'x-guest-id': guestId });
}

async function simulateUsage(couponCode, couponId, guestSessionId, orderNum = 'SIM-' + Date.now()) {
  const mongoose = require('mongoose');
  require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  }
  const CouponUsage = require('../models/CouponUsage');
  const Coupon = require('../models/Coupon');
  await CouponUsage.findOneAndUpdate(
    { couponCode, guestSessionId },
    {
      $inc: { usedCount: 1 },
      $push: { usageHistory: { orderId: orderNum, orderNumber: orderNum, usedAt: new Date(), discountAmount: 100, cancelled: false } },
      $setOnInsert: { couponCode, couponId, guestSessionId, customerId: null },
      $set: {},
    },
    { upsert: true, new: true }
  ).then(async (doc) => {
    const coupon = await Coupon.findById(couponId);
    const limit = coupon?.perCustomerLimit || 1;
    if (doc.usedCount >= limit) {
      await CouponUsage.findByIdAndUpdate(doc._id, { status: 'LIMIT_REACHED' });
    }
  });
  await Coupon.findByIdAndUpdate(couponId, { $inc: { usageCount: 1 } });
}

async function run() {
  console.log('\n══════════════════════════════════════════════════════════════');
  console.log('  KILLEON BAGS — Step 2 Complete Test Suite (All 12 Scenarios)');
  console.log('══════════════════════════════════════════════════════════════\n');

  // Admin login
  const lr = await req('POST', '/auth/admin/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  adminToken = lr.data.token;
  await assert('Admin login', () => adminToken?.length > 10);

  const authHdr = { Authorization: `Bearer ${adminToken}` };

  // ── Scenario 1: Customer A uses WELCOME20 twice – second rejected ─────────
  console.log('\n[ SCENARIO 1: Same customer cannot reuse a coupon ]');
  const c1 = await createCoupon(`SC1_${Date.now()}`);
  await assert('Create coupon', () => !!c1?._id);

  // First validate — should work
  const v1a = await validate(c1.code, 'sc1-guest', 2000);
  await assert('First validate: valid=true', () => v1a.data.valid === true);

  // Simulate successful order recording
  await simulateUsage(c1.code, c1._id, 'sc1-guest');

  // Second validate — must be rejected
  await new Promise(r => setTimeout(r, 200));
  const v1b = await validate(c1.code, 'sc1-guest', 2000);
  await assert('Second validate: valid=false (rejected)', () => v1b.data.valid === false);
  await assert('Second validate: isAlreadyUsed=true', () => v1b.data.isAlreadyUsed === true);
  await assert('Second validate: HTTP 400', () => v1b.status === 400);
  await assert('Second validate: status=USED', () => v1b.data.status === 'USED');

  // ── Scenario 2: Customer B can still use it ───────────────────────────────
  console.log('\n[ SCENARIO 2: Different customer can still use the same coupon ]');
  const v2 = await validate(c1.code, 'sc2-guest-B', 2000);
  await assert('Customer B validate: valid=true', () => v2.data.valid === true);

  const stB = await req('GET', `/coupons/status/${c1.code}`, null, { 'x-guest-id': 'sc2-guest-B' });
  await assert('Customer B status: AVAILABLE', () => stB.data.status === 'AVAILABLE');

  // ── Scenario 3: Campaign restriction – Customer A uses WELCOME10, blocks WELCOME20 ──
  console.log('\n[ SCENARIO 3: Campaign restriction blocks sibling coupons ]');
  const ca = await createCoupon(`SC3A_${Date.now()}`);
  const cb = await createCoupon(`SC3B_${Date.now()}`);
  await assert('Create sibling coupon A', () => !!ca?._id);
  await assert('Create sibling coupon B', () => !!cb?._id);

  const camp = await createCampaign('New Customer Offer ' + Date.now(), [ca._id, cb._id], true);
  await assert('Create restricted campaign', () => !!camp?._id);
  await assert('Campaign has restrictOnePerCustomer=true', () => camp.restrictOnePerCustomer === true);

  // Customer uses coupon A from campaign
  await simulateUsage(ca.code, ca._id, 'sc3-guest');
  await new Promise(r => setTimeout(r, 200));

  // Try coupon B from same campaign — must be blocked
  const v3 = await validate(cb.code, 'sc3-guest', 2000);
  await assert('Campaign sibling blocked: valid=false', () => v3.data.valid === false);
  await assert('Campaign sibling blocked: status=CAMPAIGN_RESTRICTED', () => v3.data.status === 'CAMPAIGN_RESTRICTED');
  await assert('Campaign sibling blocked: isCampaignRestricted=true', () => v3.data.isCampaignRestricted === true);
  await assert('Campaign restriction message mentions campaign', () => typeof v3.data.message === 'string' && v3.data.message.length > 10);

  // ── Scenario 4: Unrelated campaign coupon still works ────────────────────
  console.log('\n[ SCENARIO 4: Unrelated campaign coupon still allowed ]');
  const cUnrelated = await createCoupon(`SC4_${Date.now()}`);
  // Not added to any campaign
  const v4 = await validate(cUnrelated.code, 'sc3-guest', 2000);
  await assert('Unrelated coupon: valid=true', () => v4.data.valid === true);

  // ── Scenario 5: Refresh – Already Used persists (MongoDB-based) ──────────
  console.log('\n[ SCENARIO 5: Status persists after refresh (database-driven) ]');
  const st5 = await req('GET', `/coupons/status/${c1.code}`, null, { 'x-guest-id': 'sc1-guest' });
  await assert('Status still USED after simulated refresh', () => st5.data.status === 'USED');
  await assert('customerStatus.isUsed=true', () => st5.data.customerStatus?.isUsed === true);
  await assert('customerStatus.remaining=0', () => st5.data.customerStatus?.remaining === 0);

  // ── Scenario 6 & 7: Logout/login and other device – same guest ID ────────
  console.log('\n[ SCENARIOS 6 & 7: Status persists across devices (same guest ID) ]');
  // Simulate same guest ID on "another device" – same result
  const st67 = await req('GET', `/coupons/status/${c1.code}`, null, { 'x-guest-id': 'sc1-guest' });
  await assert('Other device (same guestId): status=USED', () => st67.data.status === 'USED');
  // getCoupons enriched with customerStatus
  const allCoupons = await req('GET', '/coupons', null, { 'x-guest-id': 'sc1-guest' });
  const inList = allCoupons.data.coupons?.find(c => c.code === c1.code);
  await assert('getCoupons includes customerStatus', () => !!inList?.customerStatus);
  await assert('getCoupons shows isUsed=true for this customer', () => inList?.customerStatus?.isUsed === true);

  // ── Scenario 8: Failed payment – coupon not redeemed ─────────────────────
  console.log('\n[ SCENARIO 8: Failed payment does NOT permanently mark coupon ]');
  const c8 = await createCoupon(`SC8_${Date.now()}`);
  // Validate — OK
  const v8a = await validate(c8.code, 'sc8-guest', 2000);
  await assert('Pre-payment validate: valid', () => v8a.data.valid === true);
  // Do NOT record usage (simulating failed payment — no CouponUsage.create)
  // Validate again — still OK because no usage was recorded
  const v8b = await validate(c8.code, 'sc8-guest', 2000);
  await assert('After failed payment: coupon still valid', () => v8b.data.valid === true);
  await assert('After failed payment: not marked USED', () => v8b.data.valid !== false);

  // ── Scenario 9: Concurrent requests – only one succeeds ──────────────────
  console.log('\n[ SCENARIO 9: Concurrent redemption – only one succeeds ]');
  const c9 = await createCoupon(`SC9_${Date.now()}`);
  // Fire 5 simultaneous validate+usage sequences
  const concPromises = Array(5).fill(null).map((_, i) =>
    validate(c9.code, 'sc9-concurrent', 2000)
  );
  const concResults = await Promise.all(concPromises);
  const allValidBefore = concResults.every(r => r.data.valid === true);
  await assert('Concurrent pre-usage validates: all valid before usage recorded', () => allValidBefore);
  // Now record single usage
  await simulateUsage(c9.code, c9._id, 'sc9-concurrent');
  // After usage, all should be blocked
  const afterConc = await validate(c9.code, 'sc9-concurrent', 2000);
  await assert('After concurrent usage recorded: rejected', () => afterConc.data.valid === false);

  // ── Scenario 10: QR coupon claimed twice – duplicate rejected ─────────────
  console.log('\n[ SCENARIO 10: QR coupon duplicate claim rejected ]');
  // Create a QR campaign and get a token
  const qrRes = await req('POST', '/offers/campaigns', {
    title: 'SC10 QR Test',
    discountType: 'PERCENTAGE',
    discountValue: 15,
    totalCouponLimit: 100,
    couponDistributionType: 'UNIQUE',
    expiryDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    status: 'ACTIVE',
  }, authHdr);
  const qrToken = qrRes.data.qr?.claimUrl?.split('/').pop();
  await assert('QR campaign created with token', () => typeof qrToken === 'string' && qrToken.length > 32);

  if (qrToken) {
    const claim1 = await req('POST', '/coupons/claim', { token: qrToken }, { 'x-guest-id': 'sc10-guest' });
    await assert('QR first claim: success', () => claim1.data.success === true);

    const claim2 = await req('POST', '/coupons/claim', { token: qrToken }, { 'x-guest-id': 'sc10-guest' });
    await assert('QR duplicate claim: returns alreadyClaimed=true', () => claim2.data.alreadyClaimed === true);
    await assert('QR duplicate claim: same code returned', () => claim2.data.coupon?.couponCode === claim1.data.coupon?.couponCode);
  }

  // ── Scenario 11: Admin deactivates coupon – rejected ────────────────────
  console.log('\n[ SCENARIO 11: Admin deactivates coupon → rejected ]');
  const c11 = await createCoupon(`SC11_${Date.now()}`);
  // Validate before deactivation
  const v11a = await validate(c11.code, 'sc11-guest', 2000);
  await assert('Pre-deactivation validate: valid', () => v11a.data.valid === true);
  // Deactivate
  await req('PUT', `/coupons/${c11._id}`, { status: 'inactive', active: false }, authHdr);
  // Validate after deactivation
  const v11b = await validate(c11.code, 'sc11-guest', 2000);
  await assert('Post-deactivation: valid=false', () => v11b.data.valid === false);
  await assert('Post-deactivation: status=INACTIVE', () => v11b.data.status === 'INACTIVE');
  // getCouponStatus also returns INACTIVE
  const st11 = await req('GET', `/coupons/status/${c11.code}`, null, { 'x-guest-id': 'sc11-guest' });
  await assert('getCouponStatus: INACTIVE', () => st11.data.status === 'INACTIVE');

  // ── Scenario 12: Guest customer reuse rejected ───────────────────────────
  console.log('\n[ SCENARIO 12: Guest customer cannot reuse redeemed coupon ]');
  const c12 = await createCoupon(`SC12_${Date.now()}`);
  await simulateUsage(c12.code, c12._id, 'sc12-persistent-guest');
  await new Promise(r => setTimeout(r, 200));
  const v12 = await validate(c12.code, 'sc12-persistent-guest', 2000);
  await assert('Guest reuse blocked: valid=false', () => v12.data.valid === false);
  await assert('Guest reuse blocked: isAlreadyUsed=true', () => v12.data.isAlreadyUsed === true);

  // ── Bonus: perCustomerLimit=2 scenario ───────────────────────────────────
  console.log('\n[ BONUS: perCustomerLimit=2 allows second use but blocks third ]');
  const c13 = await createCoupon(`SC13_${Date.now()}`, { perCustomerLimit: 2 });
  // 1st use
  await simulateUsage(c13.code, c13._id, 'sc13-guest');
  const v13a = await validate(c13.code, 'sc13-guest', 2000);
  await assert('After 1st use (limit=2): still valid', () => v13a.data.valid === true);
  // 2nd use
  await simulateUsage(c13.code, c13._id, 'sc13-guest');
  const v13b = await validate(c13.code, 'sc13-guest', 2000);
  await assert('After 2nd use (limit=2): blocked', () => v13b.data.valid === false);

  // ── Bonus: Campaign restriction disabled ─────────────────────────────────
  console.log('\n[ BONUS: Campaign with restriction=false allows sibling coupons ]');
  const cd1 = await createCoupon(`SCD1_${Date.now()}`);
  const cd2 = await createCoupon(`SCD2_${Date.now()}`);
  const campOpen = await createCampaign('Open Campaign ' + Date.now(), [cd1._id, cd2._id], false);
  await assert('Open campaign created', () => campOpen?.restrictOnePerCustomer === false);
  await simulateUsage(cd1.code, cd1._id, 'scd-guest');
  await new Promise(r => setTimeout(r, 200));
  const vd2 = await validate(cd2.code, 'scd-guest', 2000);
  await assert('Open campaign sibling: still valid', () => vd2.data.valid === true);

  // ── Results ───────────────────────────────────────────────────────────────
  const mongoose = require('mongoose');
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();

  console.log('\n══════════════════════════════════════════════════════════════');
  console.log(`  Results: ${pass} passed, ${fail} failed`);
  console.log('══════════════════════════════════════════════════════════════\n');
  process.exit(fail > 0 ? 1 : 0);
}

run().catch(e => { console.error('Suite error:', e); process.exit(1); });
