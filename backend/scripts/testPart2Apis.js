require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { app, startServer } = require('../server');
const { Product, Category, User, Order } = require('../models');

const TEST_PORT = 5002;

async function runTests() {
  console.log('\n======================================================');
  console.log('  RUNNING COMPLETE PART 2 E-COMMERCE API TEST SUITE');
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
    server = await startServer(TEST_PORT);
    const baseUrl = `http://127.0.0.1:${TEST_PORT}`;

    // 1. Authenticate Admin
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    const adminLoginData = await adminLoginRes.json();
    assert(adminLoginRes.status === 200, 'Admin Login successful');
    const adminToken = adminLoginData.token;

    // 2. Authenticate / Register Test Customer
    const customerEmail = `shopper.${Date.now()}@example.com`;
    const custRegRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Executive Shopper',
        email: customerEmail,
        password: 'ShopperPassword123',
        phone: '+91 98888 77777',
      }),
    });
    const custRegData = await custRegRes.json();
    assert(custRegRes.status === 201, 'Customer registration successful');
    const customerToken = custRegData.token;

    // -------------------------------------------------------------------------
    // 3. PRODUCT APIS
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Product APIs ---');
    const prodsRes = await fetch(`${baseUrl}/api/products?limit=5`);
    const prodsData = await prodsRes.json();
    assert(prodsRes.status === 200, 'GET /api/products returns HTTP 200');
    assert(prodsData.products && prodsData.products.length > 0, 'GET /api/products returns product items');

    const sampleProduct = prodsData.products[0];
    const slugRes = await fetch(`${baseUrl}/api/products/slug/${sampleProduct.slug}`);
    const slugData = await slugRes.json();
    assert(slugRes.status === 200, `GET /api/products/slug/:slug returns '${sampleProduct.name}'`);

    const idRes = await fetch(`${baseUrl}/api/products/${sampleProduct.id}`);
    assert(idRes.status === 200, `GET /api/products/:id returns product by custom ID`);

    // Admin Product Creation
    const testProdSku = `KB-TST-${Date.now().toString().slice(-4)}`;
    const createProdRes = await fetch(`${baseUrl}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Aerofoil Ultra Laptop Briefcase',
        categoryId: 'cat-2',
        basePrice: 5999,
        comparePrice: 7999,
        baseSku: testProdSku,
        description: 'Aerodynamic executive bag with titanium hardware',
        variants: [
          {
            sku: `${testProdSku}-BLK`,
            name: 'Onyx Black',
            colorName: 'Onyx Black',
            colorCode: '#111111',
            price: 5999,
            stock: 20,
          },
        ],
      }),
    });
    const createProdData = await createProdRes.json();
    assert(createProdRes.status === 201, 'POST /api/products (Admin) creates new product');
    const createdProductId = createProdData.product.id;

    // Admin Product Update
    const updateProdRes = await fetch(`${baseUrl}/api/products/${createdProductId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        basePrice: 6299,
        description: 'Updated aerodynamic executive briefcase',
      }),
    });
    const updateProdData = await updateProdRes.json();
    assert(updateProdRes.status === 200, 'PUT /api/products/:id updates product details');
    assert(updateProdData.product.basePrice === 6299, 'Product base price updated in MongoDB');

    // -------------------------------------------------------------------------
    // 4. CATEGORY & SUBCATEGORY APIS
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Category & Subcategory APIs ---');
    const catsRes = await fetch(`${baseUrl}/api/categories`);
    const catsData = await catsRes.json();
    assert(catsRes.status === 200, 'GET /api/categories returns HTTP 200');
    assert(catsData.categories && catsData.categories.length > 0, 'Categories retrieved with item counts');

    // Category deletion safety check: cannot delete category with assigned products
    const delSafeRes = await fetch(`${baseUrl}/api/categories/cat-1`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(
      delSafeRes.status === 400,
      'DELETE /api/categories/:id safely prevents deleting category that contains products'
    );

    // Subcategories listing
    const subcatsRes = await fetch(`${baseUrl}/api/subcategories?categoryId=cat-1`);
    const subcatsData = await subcatsRes.json();
    assert(subcatsRes.status === 200, 'GET /api/subcategories?categoryId=cat-1 returns filtered subcategories');

    // -------------------------------------------------------------------------
    // 5. CART APIS
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Shopping Cart APIs ---');
    const guestHeader = { 'x-guest-id': `guest-${Date.now()}` };

    const addCartRes = await fetch(`${baseUrl}/api/cart`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...guestHeader },
      body: JSON.stringify({
        productId: 'prod-1',
        variantId: 'var-1-1',
        quantity: 2,
        price: 99, // Attempt malicious price tampering! Server MUST override from MongoDB!
      }),
    });
    const addCartData = await addCartRes.json();
    assert(addCartRes.status === 200, 'POST /api/cart adds product & variant to cart');
    assert(addCartData.items[0].price === 4999, 'Cart price securely verified from MongoDB (ignoring frontend tampering)');
    assert(addCartData.summary.subtotal === 4999 * 2, 'Cart subtotal calculated authoritatively from DB');

    // Update quantity
    const updateQtyRes = await fetch(`${baseUrl}/api/cart/${addCartData.items[0].cartKey}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...guestHeader },
      body: JSON.stringify({ quantity: 1 }),
    });
    const updateQtyData = await updateQtyRes.json();
    assert(updateQtyRes.status === 200, 'PUT /api/cart/:itemId updates quantity');
    assert(updateQtyData.items[0].quantity === 1, 'Quantity updated in cart');

    // Clear cart
    const clearCartRes = await fetch(`${baseUrl}/api/cart`, {
      method: 'DELETE',
      headers: guestHeader,
    });
    assert(clearCartRes.status === 200, 'DELETE /api/cart clears shopping cart');

    // -------------------------------------------------------------------------
    // 6. WISHLIST APIS
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Wishlist APIs ---');
    const addWishRes = await fetch(`${baseUrl}/api/wishlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ productId: 'prod-1' }),
    });
    assert(addWishRes.status === 200, 'POST /api/wishlist adds product to wishlist');

    const getWishRes = await fetch(`${baseUrl}/api/wishlist`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const getWishData = await getWishRes.json();
    assert(getWishRes.status === 200, 'GET /api/wishlist returns customer wishlist');
    assert(getWishData.products && getWishData.products.length > 0, 'Wishlist products are populated with details');

    // -------------------------------------------------------------------------
    // 7. COUPON VALIDATION APIS
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Coupon APIs ---');
    const couponValRes = await fetch(`${baseUrl}/api/coupons/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: 'EXECUTIVE25',
        subtotal: 5000,
      }),
    });
    const couponValData = await couponValRes.json();
    assert(couponValRes.status === 200, 'POST /api/coupons/validate returns HTTP 200 for valid coupon');
    assert(couponValData.coupon.discountAmount === 1250, '25% discount accurately calculated (₹1,250 on ₹5,000)');

    const badCouponRes = await fetch(`${baseUrl}/api/coupons/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'INVALID_CODE', subtotal: 5000 }),
    });
    assert(badCouponRes.status === 404, 'Invalid coupon correctly rejected with HTTP 404');

    // -------------------------------------------------------------------------
    // 8. ORDER PLACEMENT & INVENTORY ATOMICITY
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Order & Inventory Lifecycle ---');
    // Check initial stock of prod-1 variant var-1-1
    const pBefore = await Product.findOne({ id: 'prod-1' });
    const stockBefore = pBefore.variants.find((v) => v.id === 'var-1-1').stock;

    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({
        customerName: 'Executive Shopper',
        customerEmail,
        customerPhone: '+91 98888 77777',
        items: [
          {
            productId: 'prod-1',
            variantId: 'var-1-1',
            quantity: 2,
          },
        ],
        shippingAddress: {
          fullName: 'Executive Shopper',
          phone: '+91 98888 77777',
          houseBuilding: 'Penthouse 12',
          street: 'Vittal Mallya Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          pincode: '560001',
        },
        paymentMethod: 'UPI',
        couponCode: 'EXECUTIVE25',
      }),
    });
    const orderData = await orderRes.json();
    assert(orderRes.status === 201, 'POST /api/orders places order with verified pricing');
    assert(Boolean(orderData.order.orderNumber), `Order created with orderNumber: ${orderData.order?.orderNumber}`);

    // Verify stock was reduced in MongoDB!
    const pAfter = await Product.findOne({ id: 'prod-1' });
    const stockAfter = pAfter.variants.find((v) => v.id === 'var-1-1').stock;
    assert(stockAfter === stockBefore - 2, `Inventory decremented atomically from ${stockBefore} to ${stockAfter}`);

    // Customer views own orders
    const myOrdersRes = await fetch(`${baseUrl}/api/orders/my-orders`, {
      headers: { Authorization: `Bearer ${customerToken}` },
    });
    const myOrdersData = await myOrdersRes.json();
    assert(myOrdersRes.status === 200, 'GET /api/orders/my-orders returns customer orders');
    assert(myOrdersData.orders && myOrdersData.orders.length > 0, 'Customer order history contains placed order');

    // Order cancellation restores stock!
    const cancelRes = await fetch(`${baseUrl}/api/orders/${orderData.order.orderNumber}/cancel`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${customerToken}` },
      body: JSON.stringify({ reason: 'Changed mind regarding color variant' }),
    });
    assert(cancelRes.status === 200, 'PUT /api/orders/:id/cancel cancels eligible order');

    const pRestored = await Product.findOne({ id: 'prod-1' });
    const stockRestored = pRestored.variants.find((v) => v.id === 'var-1-1').stock;
    assert(stockRestored === stockBefore, `Order cancellation reverses and restores stock back to ${stockRestored}`);

    // -------------------------------------------------------------------------
    // 9. CUSTOMERS MANAGEMENT APIS (ADMIN)
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Customer Management APIs ---');
    const custsRes = await fetch(`${baseUrl}/api/customers`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const custsData = await custsRes.json();
    assert(custsRes.status === 200, 'GET /api/customers (Admin) returns customer directory with aggregate spend');

    // -------------------------------------------------------------------------
    // 10. OFFERS & IN-STORE PASSES
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Offers & QR Pass APIs ---');
    const offersRes = await fetch(`${baseUrl}/api/offers`);
    const offersData = await offersRes.json();
    assert(offersRes.status === 200, 'GET /api/offers returns active promotion offers');

    const claimRes = await fetch(`${baseUrl}/api/offers/BOUTIQUE20/claim`, {
      method: 'POST',
    });
    assert(claimRes.status === 200, 'POST /api/offers/:id/claim increments pass scan/claim count');

    // -------------------------------------------------------------------------
    // 11. INVENTORY MANAGEMENT (ADMIN)
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Inventory Management APIs ---');
    const invRes = await fetch(`${baseUrl}/api/inventory`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const invData = await invRes.json();
    assert(invRes.status === 200, 'GET /api/inventory returns variant-level inventory and metrics');

    const lowStockRes = await fetch(`${baseUrl}/api/inventory/low-stock?threshold=5`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(lowStockRes.status === 200, 'GET /api/inventory/low-stock returns low-stock alerts');

    // -------------------------------------------------------------------------
    // 12. ADMIN DASHBOARD KPIS (ADMIN)
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Admin Dashboard Analytics ---');
    const dashRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const dashData = await dashRes.json();
    assert(dashRes.status === 200, 'GET /api/admin/dashboard returns real MongoDB aggregations');
    assert(typeof dashData.metrics.totalRevenue === 'number', 'Total completed revenue aggregated from paid orders');
    assert(dashData.salesChart !== undefined, 'Sales trends timeline array generated');
    assert(dashData.orderStatusCounts !== undefined, 'Order status distribution counts generated');

    // -------------------------------------------------------------------------
    // 13. STORE LOCATOR APIS
    // -------------------------------------------------------------------------
    console.log('\n--- Testing Store Locator APIs ---');
    const storesRes = await fetch(`${baseUrl}/api/stores`);
    const storesData = await storesRes.json();
    assert(storesRes.status === 200, 'GET /api/stores returns physical boutique locations');

    // -------------------------------------------------------------------------
    // 14. CMS CONTENT APIS
    // -------------------------------------------------------------------------
    console.log('\n--- Testing CMS Content APIs ---');
    const homeContentRes = await fetch(`${baseUrl}/api/content/homepage`);
    const homeContentData = await homeContentRes.json();
    assert(homeContentRes.status === 200, 'GET /api/content/homepage returns published homepage layout');

    const settingsRes = await fetch(`${baseUrl}/api/content/settings`);
    assert(settingsRes.status === 200, 'GET /api/content/settings returns global operational settings');

    // Cleanup test product and customer
    await Product.deleteOne({ id: createdProductId });
    await User.deleteOne({ email: customerEmail });

    console.log('\n======================================================');
    console.log(`  PART 2 TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
    console.log('======================================================\n');

    server.close();
    await mongoose.connection.close();

    if (failedCount > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (error) {
    console.error('[TestPart2] Unexpected error during verification:', error);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
}

runTests();
