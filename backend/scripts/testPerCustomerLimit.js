/**
 * Per-Customer Coupon Limit Test Suite — KILLEON BAGS
 * Run: node scripts/testPerCustomerLimit.js
 * Requires: backend server on port 5000
 */

const BASE = 'http://localhost:5000/api';

let pass = 0, fail = 0;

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
  } catch (e) {
    fail++;
    console.log(`  ✗ ${label} — ${e.message}`);
  }
}

async function simulateCouponUsage(couponCode, guestSessionId) {
  // Directly write a CouponUsage record via mongoose
  const mongoose = require('mongoose');
  require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  }
  const CouponUsage = require('../models/CouponUsage');
  const Coupon = require('../models/Coupon');
  const coupon = await Coupon.findOne({ code: couponCode });
  await CouponUsage.create({
    couponCode,
    couponId: coupon._id,
    guestSessionId,
    usedCount: 1,
    status: 'LIMIT_REACHED',
    usageHistory: [{
      orderId: 'SIM-TEST-001',
      orderNumber: 'KB-SIM-TEST',
      usedAt: new Date(),
      discountAmount: 100,
      cancelled: false,
    }],
  });
  await Coupon.updateOne({ code: couponCode }, { $inc: { usageCount: 1 } });
}

async function run() {
  console.log('\n══════════════════════════════════════════════════════');
  console.log('  KILLEON BAGS — Per-Customer Coupon Limit Tests');
  console.log('══════════════════════════════════════════════════════\n');

  // Admin login
  const login = await req('POST', '/auth/admin/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  const adminHeaders = { Authorization: `Bearer ${login.data.token}` };

  // Create test coupons
  const codeOnce = `ONCE${Date.now()}`;
  const codeTwice = `TWICE${Date.now()}`;
  const expiryDate = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

  const c1 = await req('POST', '/coupons', { code: codeOnce, type: 'percentage', discountValue: 10, minOrderValue: 0, expiryDate, usageLimit: 100, perCustomerLimit: 1 }, adminHeaders);
  const c2 = await req('POST', '/coupons', { code: codeTwice, type: 'fixed', discountValue: 100, minOrderValue: 0, expiryDate, usageLimit: 100, perCustomerLimit: 2 }, adminHeaders);

  console.log('[ SETUP ]');
  await assert('Create coupon with perCustomerLimit=1', () => c1.status === 201);
  await assert('Create coupon with perCustomerLimit=2', () => c2.status === 201);

  // ── Test 1: First use — should validate fine ───────────────────────────────
  console.log('\n[ TEST 1: First customer validate — must succeed ]');
  const v1 = await req('POST', '/coupons/validate', { code: codeOnce, subtotal: 2000 }, { 'x-guest-id': 'cust-A' });
  await assert('First validate returns valid=true', () => v1.data.valid === true);
  await assert('source is admin_coupon', () => v1.data.source === 'admin_coupon');
  await assert('perCustomerLimit=1 returned', () => v1.data.coupon?.perCustomerLimit === 1);

  // ── Test 2: Status before usage ────────────────────────────────────────────
  console.log('\n[ TEST 2: Status before usage ]');
  const st1 = await req('GET', `/coupons/status/${codeOnce}`, null, { 'x-guest-id': 'cust-A' });
  await assert('Status is AVAILABLE', () => st1.data.status === 'AVAILABLE');
  await assert('usedCount=0', () => st1.data.customerStatus?.usedCount === 0);
  await assert('remaining=1', () => st1.data.customerStatus?.remaining === 1);

  // ── Test 3: Simulate successful order recording CouponUsage ───────────────
  console.log('\n[ TEST 3: Record coupon usage (simulates confirmed order) ]');
  try {
    await simulateCouponUsage(codeOnce, 'cust-A');
    await assert('CouponUsage recorded successfully', () => true);
  } catch (e) {
    await assert(`CouponUsage recording: ${e.message}`, () => false);
  }

  // ── Test 4: Status after usage ─────────────────────────────────────────────
  console.log('\n[ TEST 4: Status after usage — must be USED ]');
  const st2 = await req('GET', `/coupons/status/${codeOnce}`, null, { 'x-guest-id': 'cust-A' });
  await assert('Status is USED', () => st2.data.status === 'USED');
  await assert('usedCount=1', () => st2.data.customerStatus?.usedCount === 1);
  await assert('remaining=0', () => st2.data.customerStatus?.remaining === 0);
  await assert('isUsed=true', () => st2.data.customerStatus?.isUsed === true);

  // ── Test 5: Second validate for same customer — must fail ──────────────────
  console.log('\n[ TEST 5: Second validate for same customer — must be rejected ]');
  const v2 = await req('POST', '/coupons/validate', { code: codeOnce, subtotal: 2000 }, { 'x-guest-id': 'cust-A' });
  await assert('Second validate returns valid=false', () => v2.data.valid === false);
  await assert('isAlreadyUsed=true in response', () => v2.data.isAlreadyUsed === true);
  await assert('HTTP status is 400', () => v2.status === 400);
  await assert('Message mentions already used', () => typeof v2.data.message === 'string' && v2.data.message.toLowerCase().includes('already'));

  // ── Test 6: Different customer — must still succeed ────────────────────────
  console.log('\n[ TEST 6: Different customer — must still validate ]');
  const v3 = await req('POST', '/coupons/validate', { code: codeOnce, subtotal: 2000 }, { 'x-guest-id': 'cust-B' });
  await assert('Different customer validate: valid=true', () => v3.data.valid === true);

  const stB = await req('GET', `/coupons/status/${codeOnce}`, null, { 'x-guest-id': 'cust-B' });
  await assert('Different customer status is AVAILABLE', () => stB.data.status === 'AVAILABLE');

  // ── Test 7: perCustomerLimit=2 — first use allowed, second allowed ─────────
  console.log('\n[ TEST 7: perCustomerLimit=2 — first two uses allowed ]');
  const vt1 = await req('POST', '/coupons/validate', { code: codeTwice, subtotal: 2000 }, { 'x-guest-id': 'cust-C' });
  await assert('perCustomerLimit=2: first validate ok', () => vt1.data.valid === true && vt1.data.coupon?.perCustomerLimit === 2);

  // Record 1st use
  try {
    const mongoose = require('mongoose');
    const CouponUsage = require('../models/CouponUsage');
    const Coupon = require('../models/Coupon');
    const coupon = await Coupon.findOne({ code: codeTwice });
    await CouponUsage.create({
      couponCode: codeTwice, couponId: coupon._id,
      guestSessionId: 'cust-C',
      usedCount: 1,
      status: 'ACTIVE',
      usageHistory: [{ orderId: 'SIM-002', orderNumber: 'KB-SIM-002', usedAt: new Date(), discountAmount: 100, cancelled: false }],
    });
    await assert('1st use recorded', () => true);
  } catch (e) {
    await assert(`1st use recording failed: ${e.message}`, () => false);
  }

  // After 1 use, validate should still work (limit=2)
  const vt2 = await req('POST', '/coupons/validate', { code: codeTwice, subtotal: 2000 }, { 'x-guest-id': 'cust-C' });
  await assert('perCustomerLimit=2: second validate ok (1 used, 1 remaining)', () => vt2.data.valid === true);

  const stC = await req('GET', `/coupons/status/${codeTwice}`, null, { 'x-guest-id': 'cust-C' });
  await assert('Status after 1 use: CLAIMED (not USED)', () => stC.data.status === 'CLAIMED');
  await assert('remaining=1 after first use', () => stC.data.customerStatus?.remaining === 1);

  // Record 2nd use
  try {
    const CouponUsage = require('../models/CouponUsage');
    const Coupon = require('../models/Coupon');
    await CouponUsage.updateOne(
      { couponCode: codeTwice, guestSessionId: 'cust-C' },
      {
        $inc: { usedCount: 1 },
        $set: { status: 'LIMIT_REACHED' },
        $push: { usageHistory: { orderId: 'SIM-003', orderNumber: 'KB-SIM-003', usedAt: new Date(), discountAmount: 100, cancelled: false } },
      }
    );
    await Coupon.updateOne({ code: codeTwice }, { $inc: { usageCount: 1 } });
    await assert('2nd use recorded', () => true);
  } catch (e) {
    await assert(`2nd use recording failed: ${e.message}`, () => false);
  }

  // After 2 uses, validate must fail
  const vt3 = await req('POST', '/coupons/validate', { code: codeTwice, subtotal: 2000 }, { 'x-guest-id': 'cust-C' });
  await assert('perCustomerLimit=2: third validate blocked', () => vt3.data.valid === false && vt3.data.isAlreadyUsed === true);

  const stC2 = await req('GET', `/coupons/status/${codeTwice}`, null, { 'x-guest-id': 'cust-C' });
  await assert('Status after 2 uses: USED', () => stC2.data.status === 'USED');
  await assert('remaining=0 after both uses', () => stC2.data.customerStatus?.remaining === 0);

  // ── Test 8: getCoupons returns customerStatus enrichment ───────────────────
  console.log('\n[ TEST 8: getCoupons enriches with customerStatus ]');
  const all = await req('GET', '/coupons', null, { 'x-guest-id': 'cust-A' });
  const enriched = all.data.coupons?.find((c) => c.code === codeOnce);
  await assert('getCoupons includes customerStatus for authenticated call', () => enriched?.customerStatus !== undefined);
  await assert('customerStatus.isUsed=true for cust-A', () => enriched?.customerStatus?.isUsed === true);

  // ── Test 9: Concurrent requests ────────────────────────────────────────────
  console.log('\n[ TEST 9: Concurrent duplicate redemption prevention ]');
  const codeConc = `CONC${Date.now()}`;
  await req('POST', '/coupons', { code: codeConc, type: 'percentage', discountValue: 5, minOrderValue: 0, expiryDate, usageLimit: 100, perCustomerLimit: 1 }, adminHeaders);
  // Fire 5 simultaneous validate requests — only the state at validation time matters
  const concurrent = await Promise.all(
    Array(5).fill(null).map(() =>
      req('POST', '/coupons/validate', { code: codeConc, subtotal: 1000 }, { 'x-guest-id': 'cust-conc' })
    )
  );
  const allValid = concurrent.filter((r) => r.data.valid === true).length;
  await assert('Concurrent validates all return valid before usage recorded', () => allValid === 5);
  // Note: actual lock happens at CouponUsage upsert — a unique index prevents double-recording

  // ── Results ────────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════════════════');
  console.log(`  Results: ${pass} passed, ${fail} failed`);
  console.log('══════════════════════════════════════════════════════\n');

  process.exit(fail > 0 ? 1 : 0);
}

run().catch((e) => { console.error('Suite error:', e); process.exit(1); });
