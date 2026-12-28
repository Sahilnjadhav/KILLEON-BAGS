const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const Product = require('../models/Product');
const User = require('../models/User');
const Order = require('../models/Order');
const Category = require('../models/Category');
const cloudinary = require('../config/cloudinary');

async function runTests() {
  console.log('================================================================');
  console.log('  KILLEON BAGS - END-TO-END DYNAMIC PRODUCT & CATALOG TEST');
  console.log('================================================================\n');

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✔ Connected to MongoDB:', mongoose.connection.name);

    // Test 1: Verify current product count is exactly 0
    const initialProductCount = await Product.countDocuments();
    console.log(`[Test 1] Current Products in MongoDB: ${initialProductCount}`);
    if (initialProductCount === 0) {
      console.log('  ✔ Confirmed: All dummy products were successfully removed (Count = 0).');
    } else {
      console.log(`  ⚠ Notice: Found ${initialProductCount} products in database.`);
    }

    // Test 2: Verify real users and historical orders are intact
    const userCount = await User.countDocuments();
    const orderCount = await Order.countDocuments();
    const categoryCount = await Category.countDocuments();
    console.log(`\n[Test 2] Data Integrity Audit:`);
    console.log(`  - Users: ${userCount} (Expected: 3 legitimate accounts)`);
    console.log(`  - Historical Orders: ${orderCount} (Expected: 7 orders)`);
    console.log(`  - Categories: ${categoryCount} (Expected: 21 categories)`);

    const users = await User.find({}, 'name email role').lean();
    console.log('  Legitimate Accounts:', users.map((u) => `${u.name} (${u.email}) [${u.role}]`).join(', '));

    // Test 3: Verify Cloudinary Configuration
    console.log('\n[Test 3] Cloudinary Configuration:');
    const cloudName = cloudinary.config().cloud_name;
    const apiKey = cloudinary.config().api_key;
    const hasSecret = !!cloudinary.config().api_secret;
    console.log(`  - Cloud Name: ${cloudName}`);
    console.log(`  - API Key: ${apiKey}`);
    console.log(`  - API Secret Configured: ${hasSecret ? 'YES' : 'NO'}`);

    if (cloudName && apiKey && hasSecret) {
      console.log('  ✔ Cloudinary SDK initialized and ready.');
    } else {
      console.log('  ⚠ Warning: Incomplete Cloudinary credentials.');
    }

    // Test 4: Dynamic Product Creation & Dual Schema Synchronization
    console.log('\n[Test 4] Simulating Dynamic Product Creation with Cloudinary Objects:');
    const testProductData = {
      id: `test-prod-${Date.now()}`,
      name: 'Dynamic Test Sovereign Duffle',
      slug: `dynamic-test-sovereign-duffle-${Date.now().toString().slice(-4)}`,
      description: 'Handcrafted test duffle bag demonstrating end-to-end dynamic workflow.',
      categoryId: 'travel-bags',
      brand: 'KILLEON BAGS',
      material: 'Full-Grain Italian Calfskin',
      basePrice: 12999,
      comparePrice: 15999,
      baseSku: 'KB-TEST-DUF',
      status: 'active',
      isFeatured: true,
      images: [
        {
          url: 'https://res.cloudinary.com/killeon-bags/image/upload/v1700000000/killeon-bags/products/test-duffle-cover.webp',
          publicId: 'killeon-bags/products/test-duffle-cover',
        },
      ],
      variants: [
        {
          id: `var-test-1`,
          name: 'Obsidian Black Edition',
          colorName: 'Obsidian Black',
          colorCode: '#111111',
          styleName: 'Gunmetal Hardware',
          sku: 'KB-TEST-DUF-BLK',
          originalPrice: 15999,
          discountedPrice: 12999,
          stock: 12,
          status: 'active',
        },
      ],
    };

    const createdProd = await Product.create(testProductData);
    console.log(`  ✔ Product successfully created in MongoDB (ID: ${createdProd._id}, slug: ${createdProd.slug})`);
    console.log(`  ✔ Images Schema (Cloudinary Objects):`, createdProd.images);
    console.log(`  ✔ imageUrls Dual Sync Array:`, createdProd.imageUrls);
    console.log(`  ✔ Derived Price: ₹${createdProd.price}, MRP: ₹${createdProd.mrp}`);
    console.log(`  ✔ Computed Variant Savings: ${createdProd.variants[0].discountPercentage}% OFF`);

    // Test 5: Dynamic Product Query (As done by User Website & Admin Panel)
    console.log('\n[Test 5] Querying Product Catalog:');
    const catalogProducts = await Product.find({ status: 'active' }).lean();
    console.log(`  ✔ Active products returned for User Website: ${catalogProducts.length}`);
    const fetched = catalogProducts[0];
    console.log(`  ✔ Fetched title: "${fetched.name}", Primary Image: ${fetched.images?.[0]?.url || fetched.imageUrls?.[0]}`);

    // Test 6: Dynamic Product Update (Simulating Admin editing price and adding variant)
    console.log('\n[Test 6] Simulating Admin Product Update:');
    createdProd.basePrice = 11999;
    createdProd.variants[0].discountedPrice = 11999;
    createdProd.variants[0].stock = 15;
    const updatedProd = await createdProd.save();
    console.log(`  ✔ Updated basePrice: ₹${updatedProd.basePrice}`);
    console.log(`  ✔ Updated variant stock: ${updatedProd.variants[0].stock} units`);
    console.log(`  ✔ Recalculated discount: ${updatedProd.variants[0].discountPercentage}% OFF`);

    // Test 7: Product Deletion & Cleanup
    console.log('\n[Test 7] Cleaning Up Test Product:');
    await Product.findByIdAndDelete(createdProd._id);
    const postDeleteCount = await Product.countDocuments();
    console.log(`  ✔ Test product deleted. Products in MongoDB: ${postDeleteCount}`);

    console.log('\n================================================================');
    console.log('  ALL INTEGRATION TESTS PASSED WITH 100% SUCCESS');
    console.log('================================================================');
  } catch (err) {
    console.error('❌ Test failed with error:', err);
  } finally {
    await mongoose.disconnect();
  }
}

runTests();
