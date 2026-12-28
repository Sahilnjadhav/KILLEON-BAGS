require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { app } = require('../server');
const { Product, Category, Order, User, Offer, InventoryLog } = require('../models');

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
  console.log('\n════════════════════════════════════════════════════════════════════');
  console.log('  KILLEON BAGS — STEP 3 DASHBOARD & LOW-STOCK INTEGRATION SUITE');
  console.log('════════════════════════════════════════════════════════════════════\n');

  await mongoose.connect(process.env.MONGO_URI);
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}/api`;
  const ts = Date.now();

  const createdProductIds = [];
  let createdOrderId = null;
  let createdUserId = null;

  try {
    // 1. Auth & Role Authorization
    console.log('[1] Auth & Authorization Checks');
    const unauthLow = await fetch(`${base}/inventory/low-stock`);
    const unauthDash = await fetch(`${base}/admin/dashboard`);
    assert(unauthLow.status === 401 && unauthDash.status === 401, 'Unauthenticated inventory/dashboard endpoints return 401');

    const custEmail = `qa.step3.${ts}@example.com`;
    const regRes = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'QA Step3 Customer',
        email: custEmail,
        password: 'Password123!',
        phone: '9876543210',
      }),
    });
    const regData = await regRes.json();
    assert(regRes.status === 201 && Boolean(regData.token), 'Customer registration succeeds (201)');
    createdUserId = regData.user?._id || regData.user?.id;

    const custLow = await fetch(`${base}/inventory/low-stock`, {
      headers: { Authorization: `Bearer ${regData.token}` },
    });
    const custDash = await fetch(`${base}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${regData.token}` },
    });
    assert(custLow.status === 403 && custDash.status === 403, 'Customer token rejected on admin endpoints (403)');

    const adminRes = await fetch(`${base}/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    const adminData = await adminRes.json();
    assert(adminRes.status === 200 && Boolean(adminData.token), 'Admin login succeeds (200)');
    const adminHeaders = {
      Authorization: `Bearer ${adminData.token}`,
      'Content-Type': 'application/json',
    };

    // 2. Notification Scenarios 1-6 (10, 3, 2, 1, 0, and 2->5)
    console.log('\n[2] Notification Threshold Scenarios (10, 3, 2, 1, 0, 2 -> 5)');
    const pMulti = await Product.create({
      id: `prod-step3-multi-${ts}`,
      name: `QA Step3 Multi Bag ${ts}`,
      slug: `qa-step3-multi-bag-${ts}`,
      categoryId: 'cat-1',
      basePrice: 3500,
      baseSku: `S3-M-${ts}`,
      status: 'active',
      images: [{ url: 'https://example.com/s3-bag.jpg', publicId: '' }],
      variants: [
        { id: `s3-v10-${ts}`, sku: `S3-10-${ts}`, name: 'Obsidian', colorName: 'Black', price: 3500, stock: 10 },
        { id: `s3-v3-${ts}`, sku: `S3-3-${ts}`, name: 'Chestnut', colorName: 'Brown', price: 3500, stock: 3 },
        { id: `s3-v2-${ts}`, sku: `S3-2-${ts}`, name: 'Walnut', colorName: 'Walnut', price: 3500, stock: 2 },
        { id: `s3-v1-${ts}`, sku: `S3-1-${ts}`, name: 'Saddle', colorName: 'Tan', price: 3500, stock: 1 },
        { id: `s3-v0-${ts}`, sku: `S3-0-${ts}`, name: 'Ivory', colorName: 'Cream', price: 3500, stock: 0 },
      ],
    });
    createdProductIds.push(pMulti._id);

    const low1Res = await fetch(`${base}/inventory/low-stock`, { headers: adminHeaders });
    const low1 = await low1Res.json();
    const multiAlerts = low1.alerts.filter((a) => a.productId === pMulti.id);

    assert(!multiAlerts.some((a) => a.sku === `S3-10-${ts}`), 'Scenario 1: stock=10 produces NO alert');
    assert(!multiAlerts.some((a) => a.sku === `S3-3-${ts}`), 'Scenario 2: stock=3 produces NO alert');

    const a2 = multiAlerts.find((a) => a.sku === `S3-2-${ts}`);
    const a1 = multiAlerts.find((a) => a.sku === `S3-1-${ts}`);
    const a0 = multiAlerts.find((a) => a.sku === `S3-0-${ts}`);
    assert(a2 && a2.alertStatus === 'Low Stock' && a2.severity === 'warning', 'Scenario 3: stock=2 -> Low Stock');
    assert(a1 && a1.alertStatus === 'Critical Stock' && a1.severity === 'critical', 'Scenario 4: stock=1 -> Critical Stock');
    assert(a0 && a0.alertStatus === 'Out of Stock' && a0.severity === 'out-of-stock', 'Scenario 5: stock=0 -> Out of Stock');

    // Deduplication check
    const keys = new Set(low1.alerts.map((a) => a.alertKey));
    assert(keys.size === low1.alerts.length, 'No duplicate alerts returned across all products/variants');

    // Scenario 6: Increase stock from 2 -> 5
    const upRes = await fetch(`${base}/inventory/s3-v2-${ts}`, {
      method: 'PUT',
      headers: adminHeaders,
      body: JSON.stringify({ stock: 5, reason: 'Step 3 restock verification' }),
    });
    assert(upRes.ok, 'PUT /api/inventory/:variantId increases stock from 2 to 5');

    const low2Res = await fetch(`${base}/inventory/low-stock`, { headers: adminHeaders });
    const low2 = await low2Res.json();
    assert(
      !low2.alerts.some((a) => a.sku === `S3-2-${ts}`),
      'Scenario 6: Alert disappears automatically when stock increases from 2 to 5'
    );

    // 3. Customer Order -> Stock Falls Below 3 -> Alert Triggered -> Cancel Restores
    console.log('\n[3] Customer Order -> Inventory Deduction -> Admin Alert & Dashboard Sync');
    const pOrderTarget = await Product.create({
      id: `prod-step3-ord-${ts}`,
      name: `QA Step3 Order Bag ${ts}`,
      slug: `qa-step3-order-bag-${ts}`,
      categoryId: 'cat-1',
      basePrice: 2500,
      baseSku: `S3-ORD-${ts}`,
      status: 'active',
      images: [{ url: 'https://example.com/s3-ord.jpg', publicId: '' }],
      variants: [
        { id: `s3-ord-v-${ts}`, sku: `S3-OV-${ts}`, name: 'Espresso', colorName: 'Espresso', price: 2500, stock: 4 },
      ],
    });
    createdProductIds.push(pOrderTarget._id);

    // Before order: no alert for pOrderTarget
    const preOrdLow = await (await fetch(`${base}/inventory/low-stock`, { headers: adminHeaders })).json();
    assert(!preOrdLow.alerts.some((a) => a.productId === pOrderTarget.id), 'Before order (stock=4): no low-stock alert');

    const placeRes = await fetch(`${base}/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${regData.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        customerName: 'QA Step3 Customer',
        customerEmail: custEmail,
        customerPhone: '9876543210',
        paymentMethod: 'Cash on Delivery',
        shippingAddress: {
          fullName: 'QA Step3 Customer',
          phone: '9876543210',
          houseBuilding: '101 QA Tower',
          street: 'Test Road',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001',
        },
        items: [
          {
            productId: pOrderTarget.id,
            variantId: `s3-ord-v-${ts}`,
            quantity: 2,
          },
        ],
      }),
    });
    const placeData = await placeRes.json();
    assert(placeRes.status === 201 && Boolean(placeData.order), 'Customer places order for 2 units (stock 4 -> 2)');
    createdOrderId = placeData.order?._id;

    // After order: stock = 2 -> Low Stock alert appears automatically!
    const postOrdLow = await (await fetch(`${base}/inventory/low-stock`, { headers: adminHeaders })).json();
    const ordAlert = postOrdLow.alerts.find((a) => a.productId === pOrderTarget.id);
    assert(
      Boolean(ordAlert) && ordAlert.stock === 2 && ordAlert.alertStatus === 'Low Stock',
      'Customer purchase dropping stock below 3 immediately triggers Low Stock alert'
    );

    // Dashboard metrics reflect real DB counts
    const dashRes = await fetch(`${base}/admin/dashboard`, { headers: adminHeaders });
    const dashData = await dashRes.json();
    const dbProductCount = await Product.countDocuments();
    const dbCategoryCount = await Category.countDocuments();
    const dbOrderCount = await Order.countDocuments();
    const dbCustomerCount = await User.countDocuments({ role: 'customer' });
    const dbOfferCount = await Offer.countDocuments({ status: 'active' });

    assert(
      dashRes.status === 200 &&
        dashData.metrics.totalProducts === dbProductCount &&
        dashData.metrics.totalCategories === dbCategoryCount &&
        dashData.metrics.totalOrders === dbOrderCount &&
        dashData.metrics.totalCustomers === dbCustomerCount &&
        dashData.metrics.activeOffers === dbOfferCount &&
        dashData.metrics.lowStockProducts === postOrdLow.count,
      'GET /api/admin/dashboard metrics match exact live MongoDB counts & low-stock count'
    );

    // Cancel order -> stock restores 2 -> 4 -> alert disappears
    const cancelRes = await fetch(`${base}/orders/${placeData.order.orderNumber}/cancel`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${regData.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reason: 'Step 3 QA cleanup cancel' }),
    });
    assert(cancelRes.ok, 'Customer cancels test order (restores stock 2 -> 4)');

    const postCancelLow = await (await fetch(`${base}/inventory/low-stock`, { headers: adminHeaders })).json();
    assert(
      !postCancelLow.alerts.some((a) => a.productId === pOrderTarget.id),
      'Order cancellation restoring stock >= 3 removes low-stock alert automatically'
    );

    // 4. Customer Website Public Endpoints Smoke Check
    console.log('\n[4] Customer Website Browsing APIs');
    const pubChecks = await Promise.all([
      fetch(`${base}/products`),
      fetch(`${base}/categories`),
      fetch(`${base}/subcategories`),
      fetch(`${base}/offers`),
    ]);
    assert(pubChecks.every((r) => r.ok), 'Public customer website APIs (/products, /categories, /subcategories, /offers) return 200 OK');

    console.log(`\n════════════════════════════════════════════════════════════════════`);
    console.log(`  STEP 3 INTEGRATION RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log(`════════════════════════════════════════════════════════════════════\n`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    if (createdOrderId) await Order.deleteOne({ _id: createdOrderId });
    if (createdUserId) await User.deleteOne({ _id: createdUserId });
    if (createdProductIds.length) {
      await Product.deleteMany({ _id: { $in: createdProductIds } });
      await InventoryLog.deleteMany({ productId: { $in: [`prod-step3-multi-${ts}`, `prod-step3-ord-${ts}`] } });
    }
    srv.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
