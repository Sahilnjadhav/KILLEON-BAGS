require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { app, startServer } = require('../server');
const User = require('../models/User');

const TEST_PORT = 5001;

async function runTests() {
  console.log('\n======================================================');
  console.log('  RUNNING BACKEND FOUNDATION VERIFICATION SUITE');
  console.log('======================================================\n');

  let server;
  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passedCount++;
    } else {
      console.error(`  [FAIL] ${testName}`);
      failedCount++;
    }
  }

  try {
    // 1. Start server on TEST_PORT
    server = await startServer(TEST_PORT);
    const baseUrl = `http://127.0.0.1:${TEST_PORT}`;

    // Test 1: Health Check GET /api/health
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthData = await healthRes.json();
    assert(healthRes.status === 200, 'GET /api/health returns HTTP 200');
    assert(healthData.status === 'success', 'GET /api/health status is success');
    assert(healthData.database.status === 'connected', 'GET /api/health database is connected');

    // Test 2: Customer Registration POST /api/auth/register
    const testEmail = `test.customer.${Date.now()}@example.com`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Test Customer',
        email: testEmail,
        password: 'Password123',
        phone: '+91 98765 00000',
        role: 'admin', // Attempt privilege escalation! Must be ignored and forced to 'customer'
      }),
    });
    const regData = await regRes.json();
    assert(regRes.status === 201, 'POST /api/auth/register returns HTTP 201');
    assert(Boolean(regData.token), 'POST /api/auth/register returns JWT token');
    assert(regData.user.role === 'customer', 'Public registration forces role to "customer" (prevents admin escalation)');
    assert(regData.user.password === undefined, 'User object does NOT contain password hash');

    const customerToken = regData.token;

    // Test 3: Duplicate Registration should fail with 400
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav Test Customer',
        email: testEmail,
        password: 'Password123',
      }),
    });
    assert(dupRes.status === 400, 'Duplicate registration returns HTTP 400 Bad Request');

    // Test 4: Customer Login POST /api/auth/login
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'Password123',
      }),
    });
    const loginData = await loginRes.json();
    assert(loginRes.status === 200, 'POST /api/auth/login returns HTTP 200');
    assert(Boolean(loginData.token), 'POST /api/auth/login returns JWT token');

    // Test 5: Customer Get Current User GET /api/auth/me
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const meData = await meRes.json();
    assert(meRes.status === 200, 'GET /api/auth/me returns HTTP 200');
    assert(meData.user.email === testEmail, 'GET /api/auth/me returns correct user profile');
    assert(meData.user.password === undefined, 'GET /api/auth/me does not expose password');

    // Test 6: Customer Update Profile PUT /api/auth/profile
    const updateRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        name: 'Aarav Updated Customer',
        phone: '+91 99999 88888',
      }),
    });
    const updateData = await updateRes.json();
    assert(updateRes.status === 200, 'PUT /api/auth/profile returns HTTP 200');
    assert(updateData.user.name === 'Aarav Updated Customer', 'Profile name updated correctly');
    assert(updateData.user.phone === '+91 99999 88888', 'Profile phone updated correctly');

    // Test 7: Customer Change Password PUT /api/auth/change-password
    const pwRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        currentPassword: 'Password123',
        newPassword: 'NewSecurePassword456',
      }),
    });
    const pwData = await pwRes.json();
    assert(pwRes.status === 200, 'PUT /api/auth/change-password returns HTTP 200');

    // Test 8: Login with old password fails
    const oldPwRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'Password123',
      }),
    });
    assert(oldPwRes.status === 401, 'Login with old password correctly returns 401 Unauthorized');

    // Test 9: Login with new password succeeds
    const newPwRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'NewSecurePassword456',
      }),
    });
    assert(newPwRes.status === 200, 'Login with new password returns HTTP 200');

    // Test 10: Admin Login with Customer credentials must fail with 403 Forbidden
    const fakeAdminRes = await fetch(`${baseUrl}/api/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'NewSecurePassword456',
      }),
    });
    assert(fakeAdminRes.status === 403, 'Customer credentials rejected on POST /api/auth/admin/login with 403 Forbidden');

    // Test 11: Admin Login with Seeded Superadmin credentials
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    const realAdminRes = await fetch(`${baseUrl}/api/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: adminEmail,
        password: adminPassword,
      }),
    });
    const realAdminData = await realAdminRes.json();
    assert(realAdminRes.status === 200, 'POST /api/auth/admin/login returns HTTP 200');
    assert(Boolean(realAdminData.token), 'Admin login returns JWT token');
    assert(
      realAdminData.user.role === 'admin' || realAdminData.user.role === 'superadmin',
      'Admin user has admin or superadmin role'
    );

    // Clean up test customer
    await User.deleteOne({ email: testEmail });
    console.log(`\n  [Cleanup] Removed test user ${testEmail}`);

    console.log('\n======================================================');
    console.log(`  VERIFICATION RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log('======================================================\n');

    server.close();
    await mongoose.connection.close();

    if (failedCount > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (error) {
    console.error('[Verify] Unexpected error during verification:', error);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
}

runTests();
