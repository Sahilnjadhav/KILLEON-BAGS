require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { app, startServer } = require('../server');
const { User, Product, Order } = require('../models');

const TEST_PORT = 5004;

async function runPart2Tests() {
  console.log('\n======================================================');
  console.log('  KILLEON BAGS - PART 2 CUSTOMER TO ADMIN WORKFLOW');
  console.log('======================================================\n');

  let server;
  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, testName, details = '') {
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passedCount++;
    } else {
      console.error(`  ❌ [FAIL] ${testName} ${details ? `(${details})` : ''}`);
      failedCount++;
    }
  }

  try {
    server = await startServer(TEST_PORT);
    const baseUrl = `http://127.0.0.1:${TEST_PORT}`;

    // Admin Credentials
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    // -------------------------------------------------------------------------
    // ADMIN AUTHENTICATION
    // -------------------------------------------------------------------------
    console.log('--- Admin Authentication & Role Verification ---');
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    });
    const adminLoginData = await adminLoginRes.json();
    assert(adminLoginRes.status === 200 && adminLoginData.token, 'Admin authenticated successfully with JWT');
    const adminToken = adminLoginData.token;
    assert(adminLoginData.user.role === 'admin' || adminLoginData.user.role === 'superadmin', 'Admin role verified on backend');

    // -------------------------------------------------------------------------
    // TEST 1: Empty Database State for New Customer
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 1: Empty Database Verification ---');
    const ts1 = Date.now();
    const cust1Email = `cust.workflow.1.${ts1}@killeontest.com`;
    const cust1Pass = 'Password123@Cust1';
    const cust1Name = 'Devika Pillai';

    const regCust1Res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cust1Name,
        email: cust1Email,
        password: cust1Pass,
        phone: '+91 97777 11111',
      }),
    });
    const regCust1Data = await regCust1Res.json();
    assert(regCust1Res.status === 201 && regCust1Data.token, 'Customer 1 registered with JWT');
    const cust1Token = regCust1Data.token;

    // Customer 1 Orders = 0
    const cust1OrdersRes = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    const cust1OrdersData = await cust1OrdersRes.json();
    assert(cust1OrdersData.orders.length === 0, 'Customer 1 orders initially = 0');

    // Admin searches for Customer 1 orders -> 0
    const adminCust1OrdersRes = await fetch(`${baseUrl}/api/orders?search=${encodeURIComponent(cust1Email)}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminCust1OrdersData = await adminCust1OrdersRes.json();
    assert(adminCust1OrdersData.orders.length === 0, 'Admin sees 0 orders for Customer 1 before any purchase');

    // -------------------------------------------------------------------------
    // TEST 2: Customer Places Order -> Appears in Admin Section
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 2: Customer Places Order & Admin Synchronization ---');
    const activeProduct = await Product.findOne({ status: 'active' });
    assert(Boolean(activeProduct), 'Found active catalogue product for order booking');

    const orderPayload = {
      items: [
        {
          productId: activeProduct.id || activeProduct._id.toString(),
          name: activeProduct.name,
          quantity: 2,
          color: 'Dark Chocolate',
          selectedColor: 'Dark Chocolate',
        },
      ],
      shippingAddress: {
        fullName: cust1Name,
        phone: '+91 97777 11111',
        houseBuilding: 'Skyline Villa 42',
        street: 'MG Road',
        locality: 'Central District',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560001',
      },
      paymentMethod: 'Cash on Delivery (COD)',
      shippingNotes: 'Call before delivery',
    };

    const placeRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cust1Token}`,
      },
      body: JSON.stringify(orderPayload),
    });
    const placeData = await placeRes.json();
    assert(placeRes.status === 201 && placeData.success && placeData.order, 'Customer 1 placed order successfully');
    const orderNum1 = placeData.order.orderNumber;
    assert(Boolean(orderNum1), `Created order number: ${orderNum1}`);

    // Customer sees order in My Orders
    const custCheckRes = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    const custCheckData = await custCheckRes.json();
    assert(custCheckData.orders.length === 1 && custCheckData.orders[0].orderNumber === orderNum1, 'Customer 1 sees order in My Orders dashboard');
    assert(custCheckData.orders[0].status === 'Placed', 'Initial order status is Placed');

    // Admin sees order in Admin Orders section
    const adminCheckRes = await fetch(`${baseUrl}/api/orders?search=${encodeURIComponent(orderNum1)}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminCheckData = await adminCheckRes.json();
    assert(adminCheckData.orders.length === 1, 'Admin Orders section fetches newly placed customer order');
    const adminOrder1 = adminCheckData.orders[0];
    assert(adminOrder1.customerName === cust1Name, 'Admin order shows customer name: Devika Pillai');
    assert(adminOrder1.customerEmail === cust1Email, 'Admin order shows customer email');
    assert(adminOrder1.items.length === 1 && adminOrder1.items[0].quantity === 2, 'Admin order shows product details and quantity 2');
    assert(adminOrder1.total > 0, `Admin order displays verified total: ₹${adminOrder1.total}`);

    // -------------------------------------------------------------------------
    // TEST 3: Admin Updates Order Status
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 3: Admin Updates Order Status & Tracking ---');
    const updateRes = await fetch(`${baseUrl}/api/orders/${orderNum1}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        orderStatus: 'Confirmed',
        status: 'Confirmed',
        trackingNumber: 'BLR-EXP-99281',
        shippingNotes: 'Dispatched via BlueDart luxury express courier',
      }),
    });
    const updateData = await updateRes.json();
    assert(updateRes.status === 200 && updateData.success, 'Admin updated order status to Confirmed');

    // Verify in MongoDB
    const dbOrderUpdated = await Order.findOne({ orderNumber: orderNum1 });
    assert(
      (dbOrderUpdated.orderStatus.toLowerCase() === 'confirmed' || dbOrderUpdated.status.toLowerCase() === 'confirmed') &&
      dbOrderUpdated.trackingNumber === 'BLR-EXP-99281',
      'Status change and tracking number saved in MongoDB database'
    );

    // -------------------------------------------------------------------------
    // TEST 4: Customer Checks Updated Status
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 4: Customer Dashboard Reflects Admin Update ---');
    const custStatusRes = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    const custStatusData = await custStatusRes.json();
    const custOrderUpdated = custStatusData.orders.find((o) => o.orderNumber === orderNum1);
    assert(
      custOrderUpdated &&
      (custOrderUpdated.orderStatus.toLowerCase() === 'confirmed' || custOrderUpdated.status.toLowerCase() === 'confirmed'),
      'Customer dashboard reflects updated status: Confirmed'
    );
    assert(
      custOrderUpdated.timeline.some((t) => t.status.toLowerCase() === 'confirmed'),
      'Order timeline on customer website reflects Confirmed milestone'
    );

    // -------------------------------------------------------------------------
    // TEST 5: Multiple Customers (Cross-Account Isolation & Admin Multi-View)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 5: Multiple Customers Isolation & Admin Consolidation ---');
    const ts2 = Date.now() + 50;
    const cust2Email = `cust.workflow.2.${ts2}@killeontest.com`;
    const cust2Pass = 'Password123@Cust2';
    const cust2Name = 'Vikramaditya Roy';

    const regCust2Res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cust2Name,
        email: cust2Email,
        password: cust2Pass,
        phone: '+91 97777 22222',
      }),
    });
    const regCust2Data = await regCust2Res.json();
    assert(regCust2Res.status === 201 && regCust2Data.token, 'Customer 2 registered with JWT');
    const cust2Token = regCust2Data.token;

    // Customer 2 places order
    const placeRes2 = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cust2Token}`,
      },
      body: JSON.stringify({
        items: [
          {
            productId: activeProduct.id || activeProduct._id.toString(),
            name: activeProduct.name,
            quantity: 1,
            color: 'Tan',
          },
        ],
        shippingAddress: {
          fullName: cust2Name,
          phone: '+91 97777 22222',
          houseBuilding: 'Oberoi Towers 19B',
          street: 'Nariman Point',
          locality: 'Fort',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400021',
        },
        paymentMethod: 'Cash on Delivery (COD)',
      }),
    });
    const placeData2 = await placeRes2.json();
    const orderNum2 = placeData2.order.orderNumber;
    assert(placeRes2.status === 201, `Customer 2 placed order: ${orderNum2}`);

    // Customer 1 sees ONLY Customer 1's orders
    const c1ViewRes = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    const c1ViewData = await c1ViewRes.json();
    assert(
      c1ViewData.orders.length === 1 && c1ViewData.orders[0].orderNumber === orderNum1,
      'Customer 1 sees ONLY Customer 1 order (Customer 2 order is NOT visible)'
    );

    // Customer 2 sees ONLY Customer 2's orders
    const c2ViewRes = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${cust2Token}` },
    });
    const c2ViewData = await c2ViewRes.json();
    assert(
      c2ViewData.orders.length === 1 && c2ViewData.orders[0].orderNumber === orderNum2,
      'Customer 2 sees ONLY Customer 2 order (Customer 1 order is NOT visible)'
    );

    // Admin sees BOTH orders in admin directory
    const adminAllOrdersRes = await fetch(`${baseUrl}/api/orders`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminAllOrdersData = await adminAllOrdersRes.json();
    const hasOrder1 = adminAllOrdersData.orders.some((o) => o.orderNumber === orderNum1);
    const hasOrder2 = adminAllOrdersData.orders.some((o) => o.orderNumber === orderNum2);
    assert(hasOrder1 && hasOrder2, 'Admin panel consolidates and displays ALL customer orders');

    // -------------------------------------------------------------------------
    // TEST 6: Persistence in Database
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 6: Database Persistence ---');
    const order1Persisted = await Order.findOne({ orderNumber: orderNum1 });
    const order2Persisted = await Order.findOne({ orderNumber: orderNum2 });
    assert(Boolean(order1Persisted), `Order 1 (${orderNum1}) verified directly in MongoDB`);
    assert(Boolean(order2Persisted), `Order 2 (${orderNum2}) verified directly in MongoDB`);

    // -------------------------------------------------------------------------
    // TEST 7: Security & Authorization Protection
    // -------------------------------------------------------------------------
    console.log('\n--- TEST 7: Security & Admin Privilege Enforcement ---');

    // Normal customer attempts to access Admin Orders list -> 403 Forbidden
    const custAccessAdminOrders = await fetch(`${baseUrl}/api/orders`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    assert(custAccessAdminOrders.status === 403, 'Normal customer blocked from GET /api/orders (403 Forbidden)');

    // Normal customer attempts to access Admin Dashboard Analytics -> 403 Forbidden
    const custAccessAdminDash = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    assert(custAccessAdminDash.status === 403, 'Normal customer blocked from GET /api/admin/dashboard (403 Forbidden)');

    // Normal customer attempts to update order status via admin route -> 403 Forbidden
    const custUpdateStatus = await fetch(`${baseUrl}/api/orders/${orderNum2}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cust1Token}`,
      },
      body: JSON.stringify({ orderStatus: 'cancelled' }),
    });
    assert(custUpdateStatus.status === 403, 'Normal customer blocked from PUT /api/orders/:id/status (403 Forbidden)');

    // Customer 1 attempts to view Customer 2 order details -> 403 Forbidden
    const cust1ViewCust2 = await fetch(`${baseUrl}/api/orders/${orderNum2}`, {
      headers: { Authorization: `Bearer ${cust1Token}` },
    });
    assert(cust1ViewCust2.status === 403, 'Customer 1 cannot view Customer 2 order details (403 Forbidden)');

    // Customer 1 attempts to cancel Customer 2 order -> 403 Forbidden
    const cust1CancelCust2 = await fetch(`${baseUrl}/api/orders/${orderNum2}/cancel`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cust1Token}`,
      },
      body: JSON.stringify({ reason: 'Malicious cancellation' }),
    });
    assert(cust1CancelCust2.status === 403, 'Customer 1 cannot cancel Customer 2 order (403 Forbidden)');

  } catch (error) {
    console.error('Test execution error:', error);
    failedCount++;
  } finally {
    if (server) {
      server.close();
    }
    await mongoose.connection.close();

    console.log('\n======================================================');
    console.log(`  PART 2 WORKFLOW SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log('======================================================\n');

    process.exit(failedCount > 0 ? 1 : 0);
  }
}

runPart2Tests();
