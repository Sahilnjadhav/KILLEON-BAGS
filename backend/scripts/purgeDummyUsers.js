const mongoose = require('mongoose');
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const MONGO_URI = process.env.MONGO_URI;

async function purge() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB:', MONGO_URI);

  const User = mongoose.model('User', new mongoose.Schema({}, { strict: false }));
  const Order = mongoose.model('Order', new mongoose.Schema({}, { strict: false }));
  const Address = mongoose.model('Address', new mongoose.Schema({}, { strict: false }));

  const keepEmails = ['admin@killeonbags.com', 'sahilnjadhav9763@gmail.com', 'vishal123@gmail.com'];

  // 1. Delete dummy / test users
  const deleteResult = await User.deleteMany({
    email: { $nin: keepEmails }
  });
  console.log(`Deleted ${deleteResult.deletedCount} dummy/test user records.`);

  // 2. Clear any static savedAddresses from remaining customers so they only have addresses they manually add
  // (or keep if they created them through the UI)
  const users = await User.find({ email: { $in: keepEmails } });
  for (const u of users) {
    console.log(`User: ${u.name} (${u.email}) - Saved addresses count: ${(u.savedAddresses || []).length}`);
  }

  // 3. Inspect orders
  const orders = await Order.find();
  console.log(`Total orders in DB: ${orders.length}`);
  for (const o of orders) {
    console.log(`Order ${o.orderNumber}: Customer ${o.customerName} (${o.customerEmail}) - Status: ${o.orderStatus}`);
  }

  await mongoose.disconnect();
  console.log('Finished purge.');
}

purge().catch(console.error);
