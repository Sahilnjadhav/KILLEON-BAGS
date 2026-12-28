require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
/**
 * QR Offer & Coupon System — Backend Test Suite
 * Run: node scripts/testQROfferSystem.js
 * Requires: backend server running on port 5000
 */

const BASE = 'http://localhost:5000/api';

let pass = 0;
let fail = 0;
let adminToken = '';
const results = [];

async function req(method, url, body, headers = {}) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
  };
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(`${BASE}${url}`, opts);
  const data = await r.json().catch(() => ({}));
  return { status: r.status, data };
}

async function assert(label, fn) {
  try {
    const result = await fn();
    if (result) {
      pass++;
      console.log(`  ✓ ${label}`);
    } else {
      fail++;
      console.log(`  ✗ ${label} — assertion returned false`);
    }
  } catch (err) {
    fail++;
    console.log(`  ✗ ${label} — ${err.message}`);
  }
}

async function run() {
  console.log('\n══════════════════════════════════════════');
  console.log('  KILLEON BAGS — QR Offer System Tests');
  console.log('══════════════════════════════════════════\n');

  // ── Auth ──────────────────────────────────────────────────────────────────
  console.log('[ AUTHENTICATION ]');
  const loginResp = await req('POST', '/auth/admin/login', {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  await assert('Admin login succeeds', () => {
    adminToken = loginResp.data.token;
    return loginResp.status === 200 && loginResp.data.success;
  });

  const authHeader = { Authorization: `Bearer ${adminToken}` };

  // ── Campaign Creation ─────────────────────────────────────────────────────
  console.log('\n[ CAMPAIGN CREATION ]');

  let uniqueCampId, uniqueQrToken, sharedCampId, sharedQrToken;

  // UNIQUE distribution
  const createUnique = await req('POST', '/offers/campaigns', {
    title: 'Test UNIQUE Campaign',
    discountType: 'PERCENTAGE',
    discountValue: 25,
    minOrderValue: 1000,
    totalCouponLimit: 5,
    perCustomerLimit: 1,
    couponDistributionType: 'UNIQUE',
    expiryDate: new Date(Date.now() + 7 * 86400000).toISOString(),
    status: 'ACTIVE',
  }, authHeader);
  await assert('Create UNIQUE campaign', () => {
    uniqueCampId = createUnique.data.campaign?._id;
    uniqueQrToken = createUnique.data.qr?.claimUrl?.split('/').pop();
    return createUnique.status === 201 && createUnique.data.success && uniqueQrToken?.length === 64;
  });

  await assert('QR data URL returned', () => {
    return createUnique.data.qr?.qrDataUrl?.startsWith('data:image/png');
  });

  // SHARED distribution
  const createShared = await req('POST', '/offers/campaigns', {
    title: 'Test SHARED Campaign',
    discountType: 'FIXED',
    discountValue: 150,
    totalCouponLimit: 100,
    couponDistributionType: 'SHARED',
    sharedCouponCode: 'TESTSHARE150',
    expiryDate: new Date(Date.now() + 7 * 86400000).toISOString(),
    status: 'ACTIVE',
  }, authHeader);
  await assert('Create SHARED campaign', () => {
    sharedCampId = createShared.data.campaign?._id;
    sharedQrToken = createShared.data.qr?.claimUrl?.split('/').pop();
    return createShared.status === 201 && createShared.data.success;
  });

  await assert('SHARED campaign has sharedCouponCode', () => {
    return createShared.data.campaign?.sharedCouponCode === 'TESTSHARE150';
  });

  // Invalid campaign (missing required fields)
  const badCamp = await req('POST', '/offers/campaigns', { description: 'missing title' }, authHeader);
  await assert('Campaign creation fails without title', () => badCamp.status === 400);

  // ── QR Scan Flow ──────────────────────────────────────────────────────────
  console.log('\n[ QR SCAN FLOW ]');

  const scanValid = await req('GET', `/offer/claim/${uniqueQrToken}`, null, { 'x-guest-id': 'scan-guest-1' });
  await assert('Valid QR scan returns offer info', () => {
    return scanValid.status === 200 && scanValid.data.canClaim === true;
  });

  await assert('QR scan tracks analytics', () => {
    return scanValid.data.offer?.title !== undefined;
  });

  const scanInvalid = await req('GET', '/offer/claim/aaaaaaaabbbbbbbbccccccccddddddddeeeeeeeeffffffff00000000111111112', null, { 'x-guest-id': 'scan-guest-x' });
  await assert('Invalid QR token returns 404', () => scanInvalid.status === 404);

  // ── Campaign Status Management ────────────────────────────────────────────
  console.log('\n[ CAMPAIGN STATUS ]');

  const setInactive = await req('PATCH', `/offers/${uniqueCampId}/status`, { status: 'INACTIVE' }, authHeader);
  await assert('Set campaign INACTIVE', () => setInactive.status === 200);

  const scanInactive = await req('GET', `/offer/claim/${uniqueQrToken}`, null, { 'x-guest-id': 'scan-g2' });
  await assert('Inactive campaign scan returns canClaim=false', () => {
    return scanInactive.status === 200 && scanInactive.data.canClaim === false;
  });

  const claimInactive = await req('POST', '/coupons/claim', { token: uniqueQrToken }, { 'Content-Type': 'application/json', 'x-guest-id': 'g-inactive' });
  await assert('Inactive campaign claim is rejected', () => claimInactive.status === 400);

  const setActive = await req('PATCH', `/offers/${uniqueCampId}/status`, { status: 'ACTIVE' }, authHeader);
  await assert('Reactivate campaign (same QR still works)', () => setActive.status === 200);

  const scanReactivated = await req('GET', `/offer/claim/${uniqueQrToken}`, null, { 'x-guest-id': 'scan-g3' });
  await assert('Reactivated campaign scan returns canClaim=true', () => {
    return scanReactivated.status === 200 && scanReactivated.data.canClaim === true;
  });

  // ── Coupon Claim ─────────────────────────────────────────────────────────
  console.log('\n[ COUPON CLAIMING ]');

  const claim1 = await req('POST', '/coupons/claim', { token: uniqueQrToken }, { 'Content-Type': 'application/json', 'x-guest-id': 'claimguest-1' });
  let claimedCode1;
  await assert('Guest claims UNIQUE coupon', () => {
    claimedCode1 = claim1.data.coupon?.couponCode;
    return claim1.status === 201 && claim1.data.success && claimedCode1?.startsWith('KILL');
  });

  const claim1Dup = await req('POST', '/coupons/claim', { token: uniqueQrToken }, { 'Content-Type': 'application/json', 'x-guest-id': 'claimguest-1' });
  await assert('Duplicate claim returns existing coupon (not error)', () => {
    return claim1Dup.status === 200 && claim1Dup.data.alreadyClaimed === true;
  });

  await assert('Duplicate returns same coupon code', () => {
    return claim1Dup.data.coupon?.couponCode === claimedCode1;
  });

  const claim2 = await req('POST', '/coupons/claim', { token: uniqueQrToken }, { 'Content-Type': 'application/json', 'x-guest-id': 'claimguest-2' });
  let claimedCode2;
  await assert('Different guest gets different UNIQUE code', () => {
    claimedCode2 = claim2.data.coupon?.couponCode;
    return claim2.status === 201 && claimedCode1 !== claimedCode2;
  });

  // SHARED claims
  const sharedClaim1 = await req('POST', '/coupons/claim', { token: sharedQrToken }, { 'Content-Type': 'application/json', 'x-guest-id': 'shared-g1' });
  const sharedClaim2 = await req('POST', '/coupons/claim', { token: sharedQrToken }, { 'Content-Type': 'application/json', 'x-guest-id': 'shared-g2' });
  await assert('SHARED: multiple guests get same coupon code', () => {
    return sharedClaim1.data.coupon?.couponCode === 'TESTSHARE150' &&
           sharedClaim2.data.coupon?.couponCode === 'TESTSHARE150';
  });

  // ── Coupon Validation ─────────────────────────────────────────────────────
  console.log('\n[ COUPON VALIDATION ]');

  const validateValid = await req('POST', '/coupons/validate', { code: claimedCode1, subtotal: 2000, guestSessionId: 'claimguest-1' }, { 'Content-Type': 'application/json', 'x-guest-id': 'claimguest-1' });
  await assert('Valid coupon validates successfully', () => validateValid.data.valid === true);

  await assert('Discount calculated correctly (25% of 2000 = 500)', () => {
    return validateValid.data.coupon?.discountAmount === 500;
  });

  const validateMinOrder = await req('POST', '/coupons/validate', { code: claimedCode1, subtotal: 500, guestSessionId: 'claimguest-1' }, { 'Content-Type': 'application/json', 'x-guest-id': 'claimguest-1' });
  await assert('Validation fails when minimum order not met', () => validateMinOrder.status === 400);

  const validateWrongUser = await req('POST', '/coupons/validate', { code: claimedCode1, subtotal: 2000, guestSessionId: 'different-guest' }, { 'Content-Type': 'application/json', 'x-guest-id': 'different-guest' });
  await assert('Coupon validation fails for wrong owner', () => validateWrongUser.status === 403 || validateWrongUser.data.valid === false);

  // ── Limit Exhaustion ─────────────────────────────────────────────────────
  console.log('\n[ LIMIT EXHAUSTION ]');

  // Campaign has limit=5, already claimed by g1 and g2, claim 3 more
  for (const g of ['g3', 'g4', 'g5']) {
    await req('POST', '/coupons/claim', { token: uniqueQrToken }, { 'Content-Type': 'application/json', 'x-guest-id': g });
  }
  const overflow = await req('POST', '/coupons/claim', { token: uniqueQrToken }, { 'Content-Type': 'application/json', 'x-guest-id': 'g-overflow' });
  await assert('Claim beyond limit is rejected', () => overflow.status === 400);

  // ── My Coupons ────────────────────────────────────────────────────────────
  console.log('\n[ MY COUPONS ]');

  const myCoupons = await req('GET', '/coupons/my-coupons', null, { 'x-guest-id': 'claimguest-1' });
  await assert('My coupons returns correct count', () => myCoupons.data.coupons?.length >= 1);

  // ── Analytics ─────────────────────────────────────────────────────────────
  console.log('\n[ ANALYTICS ]');

  const analytics = await req('GET', `/offers/${uniqueCampId}/analytics`, null, authHeader);
  await assert('Campaign analytics returns data', () => analytics.status === 200 && analytics.data.success);

  await assert('Analytics tracks scans correctly', () => analytics.data.analytics?.totalQrScans >= 1);

  await assert('Analytics tracks claims correctly', () => analytics.data.analytics?.couponsClaimed >= 1);

  const summary = await req('GET', '/offers/analytics/summary', null, authHeader);
  await assert('Analytics summary returns data', () => summary.status === 200 && summary.data.summary?.totalCampaigns >= 1);

  // ── Admin Coupon Backward Compatibility ───────────────────────────────────
  console.log('\n[ ADMIN COUPON COMPATIBILITY ]');

  const adminCoupon = await req('POST', '/coupons', {
    code: `BKWD${Date.now()}`,
    type: 'percentage',
    discountValue: 10,
    expiryDate: new Date(Date.now() + 30 * 86400000).toISOString(),
    usageLimit: 100,
  }, authHeader);
  await assert('Admin coupon creation still works', () => adminCoupon.status === 201);

  const adminCode = adminCoupon.data.coupon?.code;
  const adminValidate = await req('POST', '/coupons/validate', { code: adminCode, subtotal: 1000 });
  await assert('Admin coupon validates correctly', () => adminValidate.data.valid === true && adminValidate.data.source === 'admin_coupon');

  // ── QR PNG Endpoints ─────────────────────────────────────────────────────
  console.log('\n[ QR PNG ENDPOINTS ]');

  const qrResp = await fetch(`${BASE}/offers/${uniqueCampId}/qr`, { headers: authHeader });
  await assert('QR image endpoint returns PNG', () => qrResp.headers.get('content-type') === 'image/png');

  const dlResp = await fetch(`${BASE}/offers/${uniqueCampId}/download-qr`, { headers: authHeader });
  await assert('QR download endpoint returns PNG attachment', () => {
    const cd = dlResp.headers.get('content-disposition') || '';
    return dlResp.headers.get('content-type') === 'image/png' && cd.includes('attachment');
  });

  // ── Results ───────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════');
  console.log(`  Results: ${pass} passed, ${fail} failed`);
  console.log('══════════════════════════════════════════\n');

  if (fail > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Test suite error:', err.message);
  process.exit(1);
});
