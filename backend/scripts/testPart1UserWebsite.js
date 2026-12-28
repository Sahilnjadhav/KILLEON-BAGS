require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { app, startServer } = require('../server');
const { User, Product, Order } = require('../models');

const TEST_PORT = 5003;

async function runPart1Tests() {
  console.log('\n======================================================');
  console.log('  KILLEON BAGS - PART 1 USER WEBSITE INTEGRATION TESTS');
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

    // -------------------------------------------------------------------------
    // TEST A: Register a new customer and verify orders/history are initially empty
    // -------------------------------------------------------------------------
    console.log('--- TEST A: Register New Customer & Verify Zero Orders ---');
    const timestampA = Date.now();
    const customerAEmail = `cust.a.${timestampA}@testkilleon.com`;
    const customerAPassword = 'SecurePassA@2026';
    const customerAName = 'Aaditya Sen';

    const regResA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: customerAName,
        email: customerAEmail,
        password: customerAPassword,
        phone: '+91 98765 11111',
      }),
    });
    const regDataA = await regResA.json();
    assert(regResA.status === 201 && regDataA.success && regDataA.token, 'Customer A registration successful with JWT');
    const tokenA = regDataA.token;
    const userA = regDataA.user;
    assert(userA && userA._id && userA.email === customerAEmail, 'Customer A user record assigned unique ID and correct email');

    // Verify initial orders are 0 (Empty state)
    const ordersResA0 = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const ordersDataA0 = await ordersResA0.json();
    assert(ordersResA0.status === 200, 'GET /api/orders/my-orders succeeded for new customer');
    assert(Array.isArray(ordersDataA0.orders) && ordersDataA0.orders.length === 0, 'New customer initially has ZERO orders (Empty state verified)');

    // -------------------------------------------------------------------------
    // TEST B: Customer Login & Session Verification
    // -------------------------------------------------------------------------
    console.log('\n--- TEST B: Customer Login & Session Maintenance ---');
    const loginResA = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: customerAEmail,
        password: customerAPassword,
      }),
    });
    const loginDataA = await loginResA.json();
    assert(loginResA.status === 200 && loginDataA.success && loginDataA.token, 'Customer A login successful with JWT');

    // Verify current user profile endpoint (session restore)
    const meResA = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginDataA.token}` },
    });
    const meDataA = await meResA.json();
    assert(meResA.status === 200 && meDataA.user.email === customerAEmail, 'GET /api/auth/me returns authenticated customer session');

    // -------------------------------------------------------------------------
    // TEST C: Place Order & Database Persistence
    // -------------------------------------------------------------------------
    console.log('\n--- TEST C: Place Order & Save in Database ---');
    // Fetch a real active product from database
    const sampleProduct = await Product.findOne({ status: 'active' });
    assert(Boolean(sampleProduct), 'Found active product in database for order placement');

    const orderPayloadA = {
      items: [
        {
          productId: sampleProduct.id || sampleProduct._id.toString(),
          quantity: 1,
          name: sampleProduct.name,
          color: 'Dark Chocolate',
          selectedColor: 'Dark Chocolate',
        },
      ],
      shippingAddress: {
        fullName: customerAName,
        phone: '+91 98765 11111',
        houseBuilding: 'Penthouse 1204, Embassy Lake',
        street: 'Hebbal Ring Road',
        locality: 'Hebbal',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560024',
      },
      paymentMethod: 'Cash on Delivery (COD)',
      shippingNotes: 'Fragile luxury leather item',
    };

    const placeResA = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify(orderPayloadA),
    });
    const placeDataA = await placeResA.json();
    assert(placeResA.status === 201 && placeDataA.success && placeDataA.order, 'Order placed successfully (201 Created)');
    const createdOrderA = placeDataA.order;
    assert(Boolean(createdOrderA.orderNumber), `Unique order number generated: ${createdOrderA.orderNumber}`);
    assert(createdOrderA.userId.toString() === userA._id.toString(), 'Order correctly associated with Customer A user ID');
    assert(createdOrderA.items.length === 1 && createdOrderA.items[0].productName === sampleProduct.name, 'Product ID, name and items saved');
    assert(createdOrderA.total > 0, `Total amount calculated from MongoDB: ₹${createdOrderA.total}`);

    // Verify directly in MongoDB database
    const dbOrder = await Order.findOne({ orderNumber: createdOrderA.orderNumber });
    assert(Boolean(dbOrder), 'Order directly verified in MongoDB database');

    // -------------------------------------------------------------------------
    // TEST D: Verify Order Appears in My Orders (Newest First)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST D: Order Appears in My Orders ---');
    const myOrdersResA1 = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const myOrdersDataA1 = await myOrdersResA1.json();
    assert(myOrdersResA1.status === 200, 'GET /api/orders/my-orders succeeded');
    assert(myOrdersDataA1.orders.length === 1, 'My Orders now contains exactly 1 order');
    assert(myOrdersDataA1.orders[0].orderNumber === createdOrderA.orderNumber, 'Order ID matches newly placed order');
    assert(myOrdersDataA1.orders[0].status === 'Placed', 'Order status is Placed');

    // -------------------------------------------------------------------------
    // TEST E: Verify Order History & Order Details
    // -------------------------------------------------------------------------
    console.log('\n--- TEST E: Order History Details by ID ---');
    const orderDetailRes = await fetch(`${baseUrl}/api/orders/${createdOrderA.orderNumber}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const orderDetailData = await orderDetailRes.json();
    assert(orderDetailRes.status === 200 && orderDetailData.success, 'GET /api/orders/:id returns order details');
    assert(orderDetailData.order.orderNumber === createdOrderA.orderNumber, 'Order details match expected order number');
    assert(orderDetailData.order.shippingAddress.city === 'Bengaluru', 'Shipping address details preserved correctly');

    // -------------------------------------------------------------------------
    // TEST F: Two Customers Isolation Test (Zero Leakage)
    // -------------------------------------------------------------------------
    console.log('\n--- TEST F: Customer Isolation & Cross-Customer Protection ---');
    const timestampB = Date.now() + 10;
    const customerBEmail = `cust.b.${timestampB}@testkilleon.com`;
    const customerBPassword = 'SecurePassB@2026';
    const customerBName = 'Bhavna Kothari';

    const regResB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: customerBName,
        email: customerBEmail,
        password: customerBPassword,
        phone: '+91 98765 22222',
      }),
    });
    const regDataB = await regResB.json();
    assert(regResB.status === 201 && regDataB.token, 'Customer B registered successfully');
    const tokenB = regDataB.token;

    // Customer B checks My Orders -> Must have 0 orders
    const ordersResB0 = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    const ordersDataB0 = await ordersResB0.json();
    assert(ordersDataB0.orders.length === 0, 'Customer B sees 0 orders (Customer A order is NOT visible to Customer B)');

    // Customer B attempts to view Customer A's order by direct ID -> MUST BE 403 Forbidden
    const forbiddenRes = await fetch(`${baseUrl}/api/orders/${createdOrderA.orderNumber}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    assert(forbiddenRes.status === 403, 'Customer B direct access to Customer A order blocked with 403 Forbidden');

    // Customer B attempts to cancel Customer A's order -> MUST BE 403 Forbidden
    const forbiddenCancelRes = await fetch(`${baseUrl}/api/orders/${createdOrderA.orderNumber}/cancel`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({ reason: 'Malicious attempt' }),
    });
    assert(forbiddenCancelRes.status === 403, 'Customer B cannot cancel Customer A order (403 Forbidden)');

    // -------------------------------------------------------------------------
    // TEST G: Order Cancellation by Owner & MongoDB Persistence
    // -------------------------------------------------------------------------
    console.log('\n--- TEST G: Owner Order Cancellation & Persistence ---');
    const cancelResA = await fetch(`${baseUrl}/api/orders/${createdOrderA.orderNumber}/cancel`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ reason: 'Customer changed mind' }),
    });
    const cancelDataA = await cancelResA.json();
    assert(cancelResA.status === 200 && cancelDataA.success, 'Customer A successfully cancelled their eligible order');

    // Verify status updated in MongoDB directly
    const reloadedOrder = await Order.findOne({ orderNumber: createdOrderA.orderNumber });
    assert(reloadedOrder.status === 'Cancelled' || reloadedOrder.orderStatus === 'Cancelled', 'Order status verified as Cancelled in MongoDB');

  } catch (error) {
    console.error('Test execution error:', error);
    failedCount++;
  } finally {
    if (server) {
      server.close();
    }
    await mongoose.connection.close();

    console.log('\n======================================================');
    console.log(`  PART 1 TEST SUMMARY: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log('======================================================\n');

    process.exit(failedCount > 0 ? 1 : 0);
  }
}

runPart1Tests();
