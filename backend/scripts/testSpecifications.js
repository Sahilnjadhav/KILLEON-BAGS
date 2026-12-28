require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
/**
 * Test script: Technical Specifications & Fit — KILLEON BAGS
 * Run: node scripts/testSpecifications.js
 * Requires: backend running on port 5000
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

// Multipart form-data helper using Node's built-in FormData (Node 18+)
async function multipartReq(method, url, fields, adminToken) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    fd.append(k, v);
  }
  const r = await fetch(`${BASE}${url}`, {
    method,
    headers: { Authorization: `Bearer ${adminToken}` },
    body: fd,
  });
  return { status: r.status, data: await r.json().catch(() => ({})) };
}

async function assert(label, fn) {
  try {
    const result = await fn();
    if (result) { pass++; console.log(`  ✓ ${label}`); }
    else { fail++; console.log(`  ✗ ${label}`); }
  } catch (e) { fail++; console.log(`  ✗ ${label} — ${e.message}`); }
}

async function run() {
  console.log('\n══════════════════════════════════════════════════════');
  console.log('  Technical Specifications & Fit — API Test Suite');
  console.log('══════════════════════════════════════════════════════\n');

  // Admin login
  const lr = await req('POST', '/auth/admin/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  const adminToken = lr.data.token;
  await assert('Admin login', () => adminToken?.length > 10);

  // Get a category to use
  const cats = await req('GET', '/categories', null, { Authorization: `Bearer ${adminToken}` });
  const cat = cats.data.categories?.[0];
  await assert('Get category for test', () => !!cat);
  const catId = cat?._id || cat?.id;

  // ── Test 1: Create product WITH specifications ──────────────────────────
  console.log('\n[ TEST 1: Create product with full specifications ]');

  const testSpecs = {
    material: 'Full-Grain Vegan Leather + 1000D Ballistic Nylon',
    dimensions: '40cm × 12cm × 30cm',
    weight: '850g',
    capacity: '20 Litres',
    laptopCompatibility: 'Up to 15.6"',
    compartments: '3 Main Compartments',
    pockets: '6 Pockets (2 exterior, 4 interior)',
    closureType: 'YKK Zip',
    strapType: 'Adjustable Shoulder Strap',
    handleType: 'Top Grab Handle',
    waterResistance: 'Water Resistant',
    suitableFor: 'Office, Travel, College',
    carryingStyle: 'Single Shoulder',
    additionalSpecs: 'RFID-blocking pocket, USB charging port, trolley sleeve',
  };

  const variant = {
    id: 'var-spec-test-1',
    name: 'Black Edition',
    colorName: 'Classic Black',
    colorCode: '#1C1917',
    styleName: 'Matte Hardware',
    sku: `KB-SPEC-TEST-${Date.now()}`,
    originalPrice: 2999,
    discountedPrice: 2499,
    stock: 10,
    status: 'active',
    images: [],
  };

  const cr = await multipartReq('POST', '/products', {
    name: 'Test Specifications Briefcase',
    categoryId: catId,
    basePrice: '2999',
    brand: 'KILLEON BAGS',
    material: 'Full-Grain Vegan Leather',
    baseSku: `KB-SPEC-${Date.now()}`,
    status: 'active',
    specifications: JSON.stringify(testSpecs),
    variants: JSON.stringify([variant]),
  }, adminToken);

  await assert('Create product: success=true', () => cr.data.success === true);
  await assert('Create product: specifications saved', () => typeof cr.data.product?.specifications === 'object');
  await assert('Create: material saved', () => cr.data.product?.specifications?.material === testSpecs.material);
  await assert('Create: dimensions saved', () => cr.data.product?.specifications?.dimensions === testSpecs.dimensions);
  await assert('Create: weight saved', () => cr.data.product?.specifications?.weight === testSpecs.weight);
  await assert('Create: capacity saved', () => cr.data.product?.specifications?.capacity === testSpecs.capacity);
  await assert('Create: laptopCompatibility saved', () => cr.data.product?.specifications?.laptopCompatibility === testSpecs.laptopCompatibility);
  await assert('Create: compartments saved', () => cr.data.product?.specifications?.compartments === testSpecs.compartments);
  await assert('Create: pockets saved', () => cr.data.product?.specifications?.pockets === testSpecs.pockets);
  await assert('Create: closureType saved', () => cr.data.product?.specifications?.closureType === testSpecs.closureType);
  await assert('Create: strapType saved', () => cr.data.product?.specifications?.strapType === testSpecs.strapType);
  await assert('Create: handleType saved', () => cr.data.product?.specifications?.handleType === testSpecs.handleType);
  await assert('Create: waterResistance saved', () => cr.data.product?.specifications?.waterResistance === testSpecs.waterResistance);
  await assert('Create: suitableFor saved', () => cr.data.product?.specifications?.suitableFor === testSpecs.suitableFor);
  await assert('Create: carryingStyle saved', () => cr.data.product?.specifications?.carryingStyle === testSpecs.carryingStyle);
  await assert('Create: additionalSpecs saved', () => cr.data.product?.specifications?.additionalSpecs === testSpecs.additionalSpecs);

  const prodId = cr.data.product?._id;

  // ── Test 2: GET product — specs are returned ────────────────────────────
  console.log('\n[ TEST 2: GET product returns specifications ]');
  const gr = await req('GET', `/products/${prodId}`, null, { Authorization: `Bearer ${adminToken}` });
  await assert('GET: success=true', () => gr.data.success === true);
  await assert('GET: specifications object present', () => typeof gr.data.product?.specifications === 'object');
  await assert('GET: material matches', () => gr.data.product?.specifications?.material === testSpecs.material);
  await assert('GET: carryingStyle matches', () => gr.data.product?.specifications?.carryingStyle === testSpecs.carryingStyle);
  await assert('GET: additionalSpecs matches', () => gr.data.product?.specifications?.additionalSpecs === testSpecs.additionalSpecs);

  // ── Test 3: UPDATE specifications ───────────────────────────────────────
  console.log('\n[ TEST 3: UPDATE product specifications ]');
  const updatedSpecs = {
    ...testSpecs,
    material: 'Premium Ballistic Nylon UPDATED',
    dimensions: '45cm × 15cm × 35cm',
    closureType: 'Magnetic Snap',
    carryingStyle: 'Backpack',
    additionalSpecs: 'Anti-theft zipper, padded laptop sleeve',
  };

  const ur = await multipartReq('PUT', `/products/${prodId}`, {
    specifications: JSON.stringify(updatedSpecs),
  }, adminToken);

  await assert('UPDATE: success=true', () => ur.data.success === true);
  await assert('UPDATE: material updated', () => ur.data.product?.specifications?.material === 'Premium Ballistic Nylon UPDATED');
  await assert('UPDATE: dimensions updated', () => ur.data.product?.specifications?.dimensions === '45cm × 15cm × 35cm');
  await assert('UPDATE: closureType updated', () => ur.data.product?.specifications?.closureType === 'Magnetic Snap');
  await assert('UPDATE: carryingStyle updated', () => ur.data.product?.specifications?.carryingStyle === 'Backpack');
  await assert('UPDATE: other specs preserved', () => ur.data.product?.specifications?.weight === testSpecs.weight);

  // ── Test 4: Create WITHOUT specifications — no crash ──────────────────
  console.log('\n[ TEST 4: Create product WITHOUT specifications — still works ]');
  const cr2 = await multipartReq('POST', '/products', {
    name: 'Test No Specs Bag',
    categoryId: catId,
    basePrice: '1999',
    brand: 'KILLEON BAGS',
    baseSku: `KB-NOSPEC-${Date.now()}`,
    status: 'draft',
    variants: JSON.stringify([{ ...variant, sku: `KB-NOSPEC-V1-${Date.now()}` }]),
  }, adminToken);

  await assert('Create without specs: success=true', () => cr2.data.success === true);
  await assert('Create without specs: no error', () => !cr2.data.message?.includes('error'));

  const prodId2 = cr2.data.product?._id;

  // ── Test 5: Existing product fields are NOT broken by specs ─────────────
  console.log('\n[ TEST 5: Existing product fields unaffected ]');
  await assert('Product name correct', () => cr.data.product?.name === 'Test Specifications Briefcase');
  await assert('Product brand correct', () => cr.data.product?.brand === 'KILLEON BAGS');
  await assert('Product status correct', () => cr.data.product?.status === 'active');
  await assert('Variants saved', () => Array.isArray(cr.data.product?.variants) && cr.data.product.variants.length === 1);
  await assert('Variant SKU saved', () => cr.data.product?.variants?.[0]?.sku?.startsWith('KB-SPEC-TEST-'));

  // Cleanup
  if (prodId) await multipartReq('DELETE', `/products/${prodId}`, {}, adminToken);
  if (prodId2) await multipartReq('DELETE', `/products/${prodId2}`, {}, adminToken);

  // ── Results ─────────────────────────────────────────────────────────────
  console.log('\n══════════════════════════════════════════════════════');
  console.log(`  Results: ${pass} passed, ${fail} failed`);
  console.log('══════════════════════════════════════════════════════\n');
  process.exit(fail > 0 ? 1 : 0);
}

run().catch(e => { console.error('Suite error:', e); process.exit(1); });
