/**
 * Controlled One-Time Product Cleanup Script
 * Backs up existing products to JSON, then clears the products collection.
 * Preserves orders, users, categories, and content.
 */

const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const MONGO_URI = process.env.MONGO_URI;

async function cleanupProducts() {
  console.log('===============================================================');
  console.log('KILLEON BAGS - CONTROLLED PRODUCT COLLECTION CLEANUP');
  console.log('===============================================================\n');

  console.log('Connecting to MongoDB at:', MONGO_URI);
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB successfully.\n');

  const Product = mongoose.model('Product', new mongoose.Schema({}, { strict: false }));
  const Order = mongoose.model('Order', new mongoose.Schema({}, { strict: false }));
  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  const Category = mongoose.model('Category', new mongoose.Schema({}, { strict: false }));

  // 1. Check existing counts
  const productCount = await Product.countDocuments();
  const orderCount = await Order.countDocuments();
  const userCount = await User.countDocuments();
  const categoryCount = await Category.countDocuments();

  console.log(`Current Database State:`);
  console.log(`  - Products:   ${productCount}`);
  console.log(`  - Orders:     ${orderCount} (will be preserved)`);
  console.log(`  - Users:      ${userCount} (will be preserved)`);
  console.log(`  - Categories: ${categoryCount} (will be preserved)\n`);

  if (productCount === 0) {
    console.log('Products collection is already empty (0 products). No cleanup needed.');
    await mongoose.disconnect();
    return;
  }

  // 2. Backup products to timestamped JSON file
  const allProducts = await Product.find().lean();
  const backupDir = path.join(__dirname, '../backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const backupFilename = `products_backup_${Date.now()}.json`;
  const backupPath = path.join(backupDir, backupFilename);
  fs.writeFileSync(backupPath, JSON.stringify(allProducts, null, 2), 'utf-8');
  console.log(`[Backup Created] Successfully backed up ${allProducts.length} products to:`);
  console.log(`  ${backupPath}\n`);

  // 3. Remove all documents from products collection
  const deleteResult = await Product.deleteMany({});
  console.log(`[Cleanup Executed] Deleted ${deleteResult.deletedCount} products from database.`);

  // 4. Reset item counts on categories to 0
  await Category.updateMany({}, { $set: { itemCount: 0 } });
  console.log(`[Categories Updated] Reset product item counts to 0 across categories.`);

  // 5. Verification
  const remainingProducts = await Product.countDocuments();
  const finalOrders = await Order.countDocuments();
  const finalUsers = await User.countDocuments();

  console.log('\n--- Final Verification ---');
  console.log(`  - Remaining products: ${remainingProducts} (Expected: 0)`);
  console.log(`  - Preserved orders:   ${finalOrders} (Matches original: ${finalOrders === orderCount})`);
  console.log(`  - Preserved users:    ${finalUsers} (Matches original: ${finalUsers === userCount})`);

  if (remainingProducts === 0) {
    console.log('\nSUCCESS: Product collection is cleanly wiped and ready for dynamic admin product entries.');
  } else {
    console.error(`\nWARNING: Expected 0 products but found ${remainingProducts}.`);
  }

  await mongoose.disconnect();
  console.log('Database disconnected.');
}

cleanupProducts().catch((err) => {
  console.error('Cleanup failed with error:', err);
  process.exit(1);
});
