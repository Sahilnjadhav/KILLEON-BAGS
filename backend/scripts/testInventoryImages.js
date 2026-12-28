require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { app } = require('../server');
const { Product } = require('../models');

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
  await mongoose.connect(process.env.MONGO_URI);
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}/api`;
  const ts = Date.now();
  const createdIds = [];

  try {
    const loginRes = await fetch(`${base}/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    const { token } = await loginRes.json();
    const auth = { Authorization: `Bearer ${token}` };

    // 1. Existing products with images in /api/products?all=true & /api/inventory
    const prodsRes = await fetch(`${base}/products?all=true`, { headers: auth });
    const prodsData = await prodsRes.json();
    assert(prodsRes.ok && prodsData.products.length > 0, `Existing products loaded from MongoDB (${prodsData.products.length})`);

    const invRes = await fetch(`${base}/inventory`, { headers: auth });
    const invData = await invRes.json();
    assert(invRes.ok && invData.inventory.length > 0, `GET /api/inventory returns ${invData.inventory.length} items`);
    assert(
      invData.inventory.every((i) => typeof i.image === 'string' && !i.image.includes('[object Object]')),
      'All inventory image fields are valid strings (never [object Object])'
    );

    // 2. Product with image + product without image
    const pWithImg = await Product.create({
      id: `prod-img-qa-${ts}`,
      name: `QA Image Bag ${ts}`,
      slug: `qa-image-bag-${ts}`,
      categoryId: 'cat-1',
      basePrice: 2999,
      status: 'active',
      images: [{ url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/qa.jpg', publicId: '' }],
      variants: [
        {
          id: `var-img-1-${ts}`,
          sku: `QA-IMG-1-${ts}`,
          colorName: 'Black',
          price: 2999,
          stock: 5,
          image: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/qa-var.jpg',
        },
      ],
    });
    const pNoImg = await Product.create({
      id: `prod-noimg-qa-${ts}`,
      name: `QA No Image Bag ${ts}`,
      slug: `qa-noimg-bag-${ts}`,
      categoryId: 'cat-1',
      basePrice: 1999,
      status: 'active',
      stockQuantity: 2,
      images: [],
      variants: [],
    });
    createdIds.push(pWithImg._id, pNoImg._id);

    const inv2 = await (await fetch(`${base}/inventory`, { headers: auth })).json();
    const rowWith = inv2.inventory.find((i) => i.sku === `QA-IMG-1-${ts}`);
    const rowNo = inv2.inventory.find((i) => i.productId === pNoImg.id);
    assert(rowWith && rowWith.image === 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/qa-var.jpg', 'New product variant image returned accurately');
    assert(rowNo && rowNo.image === '', 'Product without image returns empty string safely (triggers fallback UI)');

    // 3. Update product image and verify persistence
    await Product.updateOne(
      { _id: pWithImg._id },
      { $set: { 'variants.0.image': 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/qa-updated.jpg' } }
    );
    const inv3 = await (await fetch(`${base}/inventory`, { headers: auth })).json();
    const rowUpdated = inv3.inventory.find((i) => i.sku === `QA-IMG-1-${ts}`);
    assert(rowUpdated && rowUpdated.image === 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/qa-updated.jpg', 'Updated variant image reflected immediately from MongoDB');

    // 4. Customer website public endpoints
    const pubProds = await (await fetch(`${base}/products`)).json();
    assert(Array.isArray(pubProds.products) && pubProds.products.length > 0, 'Customer website /api/products unaffected');
    const firstSlug = pubProds.products[0].slug;
    const pubDetail = await fetch(`${base}/products/slug/${firstSlug}`);
    assert(pubDetail.ok, 'Customer website /api/products/slug/:slug unaffected');

    console.log(`\nINVENTORY IMAGE SUITE: ${passed} PASSED, ${failed} FAILED`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    if (createdIds.length) {
      await Product.deleteMany({ _id: { $in: createdIds } });
    }
    srv.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
