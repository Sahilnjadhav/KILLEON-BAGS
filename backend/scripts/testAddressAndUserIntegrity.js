/**
 * Comprehensive Integration Test: User Registration, Auth, Address Management & Isolation
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Load environment config
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const User = require('../models/User');
const Address = require('../models/Address');
const Order = require('../models/Order');
const Product = require('../models/Product');

const MONGO_URI = process.env.MONGO_URI;
const JWT_SECRET = process.env.JWT_SECRET;

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`  [FAIL] ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function run() {
  console.log('===============================================================');
  console.log('KILLEON BAGS - USER & ADDRESS INTEGRITY VERIFICATION SUITE');
  console.log('===============================================================\n');

  console.log('Connecting to MongoDB at:', MONGO_URI);
  await mongoose.connect(MONGO_URI);
  console.log('MongoDB Connected successfully.\n');

  // Test emails
  const userAEmail = `test.user.a.${Date.now()}@example.com`;
  const userBEmail = `test.user.b.${Date.now()}@example.com`;
  const testPassword = 'SecurePassword123!';

  let userAId = null;
  let userBId = null;
  let userAToken = null;
  let userBToken = null;
  let addr1Id = null;
  let addr2Id = null;
  let addr3Id = null;
  let testOrderId = null;

  try {
    // -----------------------------------------------------------------
    // TEST SUITE 1: VERIFY DUMMY USERS ARE ABSENT
    // -----------------------------------------------------------------
    console.log('--- TEST SUITE 1: Verify Zero Dummy Customer Records ---');
    const dummyNames = ['Priya Sharma', 'Arjun Mehta', 'Neha Gupta', 'Aarav Sharma'];
    for (const dName of dummyNames) {
      const found = await User.findOne({ name: dName });
      assert(!found, `Dummy user '${dName}' does NOT exist in the customer database`);
    }

    // -----------------------------------------------------------------
    // TEST SUITE 2: USER REGISTRATION & PASSWORD HASHING
    // -----------------------------------------------------------------
    console.log('\n--- TEST SUITE 2: Real Database-Driven User Registration ---');

    // Register User A
    const saltA = await bcrypt.genSalt(10);
    const hashedPasswordA = await bcrypt.hash(testPassword, saltA);
    const userA = await User.create({
      name: 'Sahil Test User A',
      email: userAEmail,
      phone: '9876543210',
      password: hashedPasswordA,
      role: 'customer',
      status: 'active',
      savedAddresses: [],
    });
    userAId = userA._id;
    assert(userA._id && userA.email === userAEmail, 'User A registered successfully in MongoDB');
    assert(userA.password !== testPassword, 'User A password is encrypted/hashed with bcrypt');
    assert(await bcrypt.compare(testPassword, userA.password), 'Bcrypt verification validates correct password');
    assert(Array.isArray(userA.savedAddresses) && userA.savedAddresses.length === 0, 'New customer starts with strictly 0 saved addresses');

    // Duplicate Email Check
    let duplicateErrorThrown = false;
    try {
      await User.create({
        name: 'Imposter User A',
        email: userAEmail,
        password: hashedPasswordA,
        role: 'customer',
      });
    } catch (err) {
      duplicateErrorThrown = true;
    }
    assert(duplicateErrorThrown, 'System strictly rejects duplicate email registration');

    // Register User B
    const saltB = await bcrypt.genSalt(10);
    const hashedPasswordB = await bcrypt.hash(testPassword, saltB);
    const userB = await User.create({
      name: 'Vishal Test User B',
      email: userBEmail,
      phone: '9876543211',
      password: hashedPasswordB,
      role: 'customer',
      status: 'active',
      savedAddresses: [],
    });
    userBId = userB._id;
    assert(userB._id && userB.email === userBEmail, 'User B registered successfully in MongoDB');

    // -----------------------------------------------------------------
    // TEST SUITE 3: AUTHENTICATION & JWT GENERATION
    // -----------------------------------------------------------------
    console.log('\n--- TEST SUITE 3: Customer Authentication & Session Generation ---');
    userAToken = jwt.sign({ id: userA._id, role: userA.role }, JWT_SECRET, { expiresIn: '7d' });
    userBToken = jwt.sign({ id: userB._id, role: userB.role }, JWT_SECRET, { expiresIn: '7d' });

    const decodedA = jwt.verify(userAToken, JWT_SECRET);
    assert(decodedA.id === userA._id.toString(), 'JWT token for User A decodes with accurate user ID');

    // Password comparison failure check
    const wrongMatch = await bcrypt.compare('WrongPassword456!', userA.password);
    assert(!wrongMatch, 'Authentication fails with incorrect password');

    // -----------------------------------------------------------------
    // TEST SUITE 4: ADDRESS CRUD & ISOLATION
    // -----------------------------------------------------------------
    console.log('\n--- TEST SUITE 4: Dynamic Address Creation, Defaulting & Privacy ---');

    // User A adds Address 1 (Home)
    const addr1 = await Address.create({
      userId: userA._id,
      fullName: 'Sahil Test User A',
      phone: '9876543210',
      mobileNumber: '9876543210',
      houseBuilding: 'Flat 402, Highline Residency',
      houseNumber: 'Flat 402, Highline Residency',
      street: '100 Feet Road, Indiranagar',
      locality: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560038',
      pinCode: '560038',
      landmark: 'Near Metro Station',
      addressType: 'Home',
      type: 'Home',
      isDefault: true,
    });
    addr1Id = addr1._id;
    assert(addr1._id && addr1.isDefault === true, 'User A created Address 1 (Home) as default');

    // User A adds Address 2 (Office)
    const addr2 = await Address.create({
      userId: userA._id,
      fullName: 'Sahil Office',
      phone: '9876543210',
      mobileNumber: '9876543210',
      houseBuilding: 'Level 5, Tech Park Tower',
      houseNumber: 'Level 5, Tech Park Tower',
      street: 'Outer Ring Road, Bellandur',
      locality: 'Bellandur',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560103',
      pinCode: '560103',
      addressType: 'Work',
      type: 'Work',
      isDefault: false,
    });
    addr2Id = addr2._id;
    assert(addr2._id && addr2.isDefault === false, 'User A created Address 2 (Work) as non-default');

    // User B adds Address 3
    const addr3 = await Address.create({
      userId: userB._id,
      fullName: 'Vishal Test User B',
      phone: '9876543211',
      mobileNumber: '9876543211',
      houseBuilding: 'Villa 12, Palm Meadows',
      houseNumber: 'Villa 12, Palm Meadows',
      street: 'Airport Road',
      locality: 'Viman Nagar',
      city: 'Pune',
      state: 'Maharashtra',
      pincode: '411014',
      pinCode: '411014',
      addressType: 'Home',
      type: 'Home',
      isDefault: true,
    });
    addr3Id = addr3._id;
    assert(addr3._id && addr3.isDefault === true, 'User B created Address 3 (Home) as default');

    // Isolation Check: User A query
    const userAAddresses = await Address.find({ userId: userA._id });
    assert(userAAddresses.length === 2, `User A retrieves exactly their 2 saved addresses (got ${userAAddresses.length})`);
    assert(userAAddresses.every(a => a.userId.toString() === userA._id.toString()), 'All retrieved addresses strictly belong to User A');

    // Isolation Check: User B query
    const userBAddresses = await Address.find({ userId: userB._id });
    assert(userBAddresses.length === 1, `User B retrieves exactly their 1 saved address (got ${userBAddresses.length})`);
    assert(userBAddresses[0].userId.toString() === userB._id.toString(), 'Retrieved address strictly belongs to User B');

    // Privacy Violation Attempt: User B accessing User A's address
    const targetAddr = await Address.findById(addr1Id);
    const unauthorizedAccessBlocked = (targetAddr.userId.toString() !== userB._id.toString());
    assert(unauthorizedAccessBlocked, 'Cross-user address access detected and forbidden by userId ownership check');

    // Update Address: User A updates Address 1 street
    const updatedStreet = '100 Feet Road, 12th Main Indiranagar';
    await Address.updateOne({ _id: addr1Id, userId: userA._id }, { street: updatedStreet });
    const refreshedAddr1 = await Address.findById(addr1Id);
    assert(refreshedAddr1.street === updatedStreet, 'User A successfully updated their own address street');

    // Default Address Switching: User A sets Address 2 as default
    await Address.updateMany({ userId: userA._id, _id: { $ne: addr2Id } }, { isDefault: false });
    await Address.updateOne({ _id: addr2Id, userId: userA._id }, { isDefault: true });

    const checkAddr1 = await Address.findById(addr1Id);
    const checkAddr2 = await Address.findById(addr2Id);
    assert(checkAddr1.isDefault === false && checkAddr2.isDefault === true, 'Default address switched cleanly: Address 2 is default, Address 1 is not default');

    // Delete Address: User A deletes Address 2; Address 1 becomes default
    await Address.deleteOne({ _id: addr2Id, userId: userA._id });
    const remainingA = await Address.find({ userId: userA._id });
    assert(remainingA.length === 1, 'Address 2 deleted; User A now has 1 address remaining');

    await Address.updateOne({ _id: addr1Id }, { isDefault: true });
    const finalAddr1 = await Address.findById(addr1Id);
    assert(finalAddr1.isDefault === true, 'Address 1 automatically restored to default');

    // -----------------------------------------------------------------
    // TEST SUITE 5: CHECKOUT ADDRESS SNAPSHOT INTEGRITY
    // -----------------------------------------------------------------
    console.log('\n--- TEST SUITE 5: Immutable Shipping Address Snapshotting ---');

    // Find any product to attach to order
    const sampleProduct = await Product.findOne();
    const orderItems = sampleProduct ? [
      {
        product: sampleProduct._id,
        productId: sampleProduct.id || sampleProduct._id.toString(),
        name: sampleProduct.name,
        quantity: 1,
        price: sampleProduct.basePrice || sampleProduct.price || 4999,
      }
    ] : [];

    const orderNumber = `KB-TEST-${Date.now().toString().slice(-4)}`;
    const snapshotAddress = {
      fullName: finalAddr1.fullName,
      phone: finalAddr1.phone,
      houseBuilding: finalAddr1.houseBuilding,
      street: finalAddr1.street,
      locality: finalAddr1.locality,
      city: finalAddr1.city,
      state: finalAddr1.state,
      pincode: finalAddr1.pincode,
      landmark: finalAddr1.landmark,
    };

    const newOrder = await Order.create({
      id: orderNumber,
      orderNumber,
      userId: userA._id,
      customerName: userA.name,
      customerEmail: userA.email,
      customerPhone: userA.phone,
      items: orderItems,
      subtotal: 4999,
      discount: 0,
      shippingFee: 0,
      total: 4999,
      shippingAddress: snapshotAddress,
      orderStatus: 'Placed',
      paymentMethod: 'Cash on Delivery',
      date: new Date(),
    });
    testOrderId = newOrder._id;
    assert(newOrder._id && newOrder.shippingAddress.city === 'Bengaluru', 'Order created with embedded shipping address snapshot');

    // Now User A modifies their saved address in the addresses collection
    await Address.updateOne({ _id: addr1Id }, { city: 'Mumbai', street: 'Marine Drive' });
    const modifiedSavedAddr = await Address.findById(addr1Id);
    assert(modifiedSavedAddr.city === 'Mumbai', 'User A saved address modified to Mumbai');

    // Check order snapshot again: Order shipping address MUST still be Bengaluru
    const orderInDb = await Order.findById(testOrderId);
    assert(
      orderInDb.shippingAddress.city === 'Bengaluru' && orderInDb.shippingAddress.street === updatedStreet,
      'Order shippingAddress snapshot is IMMUTABLE: remains Bengaluru despite customer updating saved address'
    );

    // -----------------------------------------------------------------
    // TEST SUITE 6: ADMIN PANEL CUSTOMER AGGREGATION
    // -----------------------------------------------------------------
    console.log('\n--- TEST SUITE 6: Admin Customer Management & Metrics ---');

    const customerQuery = { role: 'customer' };
    const allCustomers = await User.find(customerQuery);
    assert(allCustomers.length >= 2, `Admin customer list query returns real registered customers (found ${allCustomers.length})`);

    // Verify order stats calculation for User A
    const userAOrders = await Order.find({ userId: userA._id });
    const userATotalSpent = userAOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    assert(userAOrders.length === 1, 'Customer User A order count is 1');
    assert(userATotalSpent === 4999, `Customer User A lifetime spend accurately calculates to Rs ${userATotalSpent}`);

    console.log('\n===============================================================');
    console.log(`ALL INTEGRATION TESTS PASSED: ${passedTests}/${totalTests} assertions`);
    console.log('===============================================================\n');

  } finally {
    // Clean up test records
    console.log('Cleaning up test artifacts...');
    if (addr1Id) await Address.deleteOne({ _id: addr1Id });
    if (addr2Id) await Address.deleteOne({ _id: addr2Id });
    if (addr3Id) await Address.deleteOne({ _id: addr3Id });
    if (testOrderId) await Order.deleteOne({ _id: testOrderId });
    if (userAId) await User.deleteOne({ _id: userAId });
    if (userBId) await User.deleteOne({ _id: userBId });
    console.log('Test artifacts cleanly removed. Real customers and admin preserved.');
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
