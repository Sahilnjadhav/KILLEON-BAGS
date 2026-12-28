/**
 * Migration: Ensure CouponUsage indexes exist in MongoDB
 * Run once after deploying the new code:
 *   node scripts/migrateCouponUsageIndexes.js
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

async function run() {
  console.log('[Migration] Connecting to MongoDB…');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('[Migration] Connected:', mongoose.connection.name);

  // Ensure CouponUsage model is registered
  require('../models/CouponUsage');
  require('../models/IssuedCoupon');

  const db = mongoose.connection.db;

  // ── CouponUsage indexes ───────────────────────────────────────────────────
  const cuColl = db.collection('couponusages');

  const cuIndexes = await cuColl.indexes().catch(() => []);
  const cuIndexNames = cuIndexes.map((i) => i.name);

  if (!cuIndexNames.includes('unique_customer_coupon_usage')) {
    await cuColl.createIndex(
      { couponCode: 1, customerId: 1 },
      {
        unique: true,
        partialFilterExpression: { customerId: { $exists: true, $type: 'objectId' } },
        name: 'unique_customer_coupon_usage',
        background: true,
      }
    );
    console.log('[Migration] Created: unique_customer_coupon_usage');
  } else {
    console.log('[Migration] Exists: unique_customer_coupon_usage');
  }

  if (!cuIndexNames.includes('unique_guest_coupon_usage')) {
    await cuColl.createIndex(
      { couponCode: 1, guestSessionId: 1 },
      {
        unique: true,
        partialFilterExpression: { guestSessionId: { $exists: true, $type: 'string' } },
        name: 'unique_guest_coupon_usage',
        background: true,
      }
    );
    console.log('[Migration] Created: unique_guest_coupon_usage');
  } else {
    console.log('[Migration] Exists: unique_guest_coupon_usage');
  }

  // ── IssuedCoupon: drop old unique couponCode index (if it still exists) ────
  const icColl = db.collection('issuedcoupons');
  const icIndexes = await icColl.indexes().catch(() => []);
  const oldUnique = icIndexes.find((i) => i.name === 'couponCode_1' && i.unique);
  if (oldUnique) {
    await icColl.dropIndex('couponCode_1');
    console.log('[Migration] Dropped old unique index: issuedcoupons.couponCode_1');
  } else {
    console.log('[Migration] No stale unique index on issuedcoupons.couponCode — OK');
  }

  // ── Ensure perCustomerLimit field exists on all Coupon documents ────────────
  const couponColl = db.collection('coupons');
  const updateResult = await couponColl.updateMany(
    { perCustomerLimit: { $exists: false } },
    { $set: { perCustomerLimit: 1 } }
  );
  if (updateResult.modifiedCount > 0) {
    console.log(`[Migration] Added perCustomerLimit=1 to ${updateResult.modifiedCount} existing coupons`);
  } else {
    console.log('[Migration] All coupons already have perCustomerLimit — OK');
  }

  console.log('\n[Migration] Complete. All indexes and defaults are in place.');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('[Migration] FAILED:', err.message);
  process.exit(1);
});
