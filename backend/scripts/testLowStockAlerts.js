require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { app } = require('../server');
const { Product, InventoryLog } = require('../models');

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    console.log(`  [PASS] ${msg}`);
    passed++;
  } else {
    console.error(`  [FAIL] ${msg}`);
    failed++;
  }
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}/api`;
  const ts = Date.now();
  const createdIds = [];

  try {
    // 1. Auth guard
    const unauth = await fetch(`${base}/inventory/low-stock`);
    assert(unauth.status === 401, 'Unauthenticated GET /api/inventory/low-stock rejected (401)');

    // 2. Admin login
    const loginRes = await fetch(`${base}/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    const { token } = await loginRes.json();
    assert(Boolean(token), 'Admin login succeeded');
    const authHeaders = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    // 3. Create test products (variants: 0, 1, 2, 3, 5; non-variant: 2)
    const pVar = await Product.create({
      id: `prod-ls-var-${ts}`,
      name: `QA Variant Alert Bag ${ts}`,
      slug: `qa-variant-alert-bag-${ts}`,
      categoryId: 'cat-1',
      basePrice: 4999,
      baseSku: `QA-VAR-${ts}`,
      status: 'active',
      images: [{ url: 'https://example.com/bag.jpg', publicId: '' }],
      variants: [
        { id: `var-0-${ts}`, sku: `QA-V0-${ts}`, name: 'Jet Black', colorName: 'Black', price: 4999, stock: 0 },
        { id: `var-1-${ts}`, sku: `QA-V1-${ts}`, name: 'Cognac Tan', colorName: 'Tan', price: 4999, stock: 1 },
        { id: `var-2-${ts}`, sku: `QA-V2-${ts}`, name: 'Olive Green', colorName: 'Olive', price: 4999, stock: 2 },
        { id: `var-3-${ts}`, sku: `QA-V3-${ts}`, name: 'Navy Blue', colorName: 'Navy', price: 4999, stock: 3 },
        { id: `var-5-${ts}`, sku: `QA-V5-${ts}`, name: 'Sandstone', colorName: 'Sand', price: 4999, stock: 5 },
      ],
    });
    createdIds.push(pVar._id);

    const pNoVar = await Product.create({
      id: `prod-ls-novar-${ts}`,
      name: `QA Single Alert Pouch ${ts}`,
      slug: `qa-single-alert-pouch-${ts}`,
      categoryId: 'cat-1',
      basePrice: 1999,
      baseSku: `QA-NV-${ts}`,
      sku: `QA-NV-${ts}`,
      stockQuantity: 2,
      status: 'active',
      images: [{ url: 'https://example.com/pouch.jpg', publicId: '' }],
      variants: [],
    });
    createdIds.push(pNoVar._id);

    // 4. Fetch /api/inventory/low-stock
    const lsRes = await fetch(`${base}/inventory/low-stock`, { headers: authHeaders });
    const lsData = await lsRes.json();
    assert(lsRes.status === 200 && lsData.threshold === 3, 'GET /api/inventory/low-stock defaults to threshold < 3');

    const qaAlerts = lsData.alerts.filter((a) => a.productId === pVar.id || a.productId === pNoVar.id);
    assert(qaAlerts.length === 4, 'Exactly 4 alerts generated (variants 0,1,2 + no-variant 2; 3 and 5 excluded)');

    const a0 = qaAlerts.find((a) => a.sku === `QA-V0-${ts}`);
    const a1 = qaAlerts.find((a) => a.sku === `QA-V1-${ts}`);
    const a2 = qaAlerts.find((a) => a.sku === `QA-V2-${ts}`);
    const aNv = qaAlerts.find((a) => a.sku === `QA-NV-${ts}`);

    assert(a0 && a0.alertStatus === 'Out of Stock' && a0.stock === 0 && a0.productImage === 'https://example.com/bag.jpg', '0 units -> Out of Stock with product image');
    assert(a1 && a1.alertStatus === 'Critical Stock' && a1.stock === 1, '1 unit -> Critical Stock');
    assert(a2 && a2.alertStatus === 'Low Stock' && a2.stock === 2, '2 units -> Low Stock');
    assert(aNv && aNv.alertStatus === 'Low Stock' && aNv.variantName === 'Default' && aNv.stock === 2, 'No-variant product stockQuantity=2 -> Low Stock');

    // 5. Update stock to >= 3 via PUT /api/inventory/:variantId (both {stock} and {type, quantity})
    const up1 = await fetch(`${base}/inventory/var-2-${ts}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ stock: 3, reason: 'Restock QA' }),
    });
    assert(up1.ok, 'PUT /api/inventory/:variantId updates variant stock to 3');

    const up2 = await fetch(`${base}/inventory/${pNoVar.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ type: 'add', quantity: 2, reason: 'Restock QA' }),
    });
    assert(up2.ok, 'PUT /api/inventory/:productId updates no-variant stock via {type, quantity} to 4');

    const lsRes2 = await fetch(`${base}/inventory/low-stock`, { headers: authHeaders });
    const lsData2 = await lsRes2.json();
    const qaAlerts2 = lsData2.alerts.filter((a) => a.productId === pVar.id || a.productId === pNoVar.id);
    assert(qaAlerts2.length === 2, 'Alerts automatically removed when stock becomes >= 3 (2 remain: 0 and 1)');

    // 6. Reduce variant 5 -> 1 and verify new Critical alert appears
    const up3 = await fetch(`${base}/inventory/var-5-${ts}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ stock: 1, reason: 'Order QA' }),
    });
    assert(up3.ok, 'PUT /api/inventory/:variantId reduces stock from 5 to 1');

    const lsRes3 = await fetch(`${base}/inventory/low-stock`, { headers: authHeaders });
    const lsData3 = await lsRes3.json();
    const a5 = lsData3.alerts.find((a) => a.sku === `QA-V5-${ts}`);
    assert(a5 && a5.alertStatus === 'Critical Stock' && a5.stock === 1, 'Stock reduced to 1 automatically triggers Critical Stock alert');

    console.log(`\nLOW-STOCK ALERT SUITE: ${passed} PASSED, ${failed} FAILED`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    if (createdIds.length) {
      await Product.deleteMany({ _id: { $in: createdIds } });
      await InventoryLog.deleteMany({ productId: { $in: [`prod-ls-var-${ts}`, `prod-ls-novar-${ts}`] } });
    }
    srv.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
