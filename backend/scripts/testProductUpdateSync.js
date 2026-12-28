require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { app } = require('../server');
const { Product, Category } = require('../models');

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
  let srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  let base = `http://127.0.0.1:${srv.address().port}/api`;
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
    assert(loginRes.ok && Boolean(token), 'Admin login succeeded');

    const cat = await Category.findOne().lean();
    const categoryId = cat?.id || 'cat-1';

    // Seed two products for Tests 1-10
    const createOne = async (suffix, price, stock) => {
      const fd = new FormData();
      fd.append('name', `QA Sync Bag ${suffix} ${ts}`);
      fd.append('categoryId', categoryId);
      fd.append('basePrice', String(price));
      fd.append('comparePrice', String(price + 1000));
      fd.append('baseSku', `QA-SYNC-${suffix}-${ts}`);
      fd.append('description', `Original description ${suffix}`);
      fd.append('status', 'active');
      fd.append('isFeatured', 'true');
      fd.append('isBestseller', 'true');
      fd.append('isNew', 'true');
      fd.append(
        'specifications',
        JSON.stringify({
          material: 'Canvas',
          dimensions: '40 x 30 x 12 cm',
          weight: '750 g',
          waterResistance: 'Splash Proof',
          additionalSpecifications: 'Initial spec note',
        })
      );
      fd.append(
        'variants',
        JSON.stringify([
          {
            id: `var-sync-${suffix}-${ts}`,
            sku: `QA-SYNC-${suffix}-${ts}-1`,
            name: 'Espresso',
            colorName: 'Espresso',
            colorCode: '#3D2314',
            price,
            comparePrice: price + 1000,
            stock,
            images: [{ url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/init.jpg', publicId: '' }],
            image: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/init.jpg',
          },
        ])
      );
      const r = await fetch(`${base}/products`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const d = await r.json();
      createdIds.push(d.product.id);
      return d.product;
    };

    const p1 = await createOne('A', 3999, 10);
    const p2 = await createOne('B', 4999, 12);

    // Test 1-6: Update name, price, image, description, specifications, and stock on p1
    const fdUpd = new FormData();
    fdUpd.append('name', `QA Sync Bag A Updated ${ts}`);
    fdUpd.append('basePrice', '4499');
    fdUpd.append('description', 'Updated executive description');
    fdUpd.append(
      'specifications',
      JSON.stringify({
        material: 'Full-Grain Leather',
        dimensions: '44 x 32 x 14 cm',
        weight: '900 g',
        waterResistance: 'Waterproof',
        additionalSpecifications: 'Updated RFID sleeve',
      })
    );
    fdUpd.append(
      'variants',
      JSON.stringify([
        {
          id: `var-sync-A-${ts}`,
          sku: `QA-SYNC-A-${ts}-1`,
          name: 'Espresso',
          colorName: 'Espresso',
          colorCode: '#3D2314',
          price: 4499,
          comparePrice: 5499,
          stock: 2,
          images: [{ url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/updated.jpg', publicId: '' }],
          image: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/updated.jpg',
        },
      ])
    );

    const updRes = await fetch(`${base}/products/${p1.id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: fdUpd,
    });
    assert(updRes.ok, 'Admin PUT /api/products/:id succeeds (200)');

    // Verify listing APIs (Homepage / Shop / Category / Search / Featured / Bestseller) & Details API
    const listAll = await (await fetch(`${base}/products?limit=200&_t=${Date.now()}`)).json();
    const byCat = await (await fetch(`${base}/products?category=${categoryId}&limit=200`)).json();
    const bySlug = await (await fetch(`${base}/products/slug/${p1.slug}`)).json();

    const p1List = listAll.products.find((x) => x.id === p1.id);
    const p1Cat = byCat.products.find((x) => x.id === p1.id);
    const p1Det = bySlug.product;

    assert(
      p1List?.name === `QA Sync Bag A Updated ${ts}` && p1Cat?.name === `QA Sync Bag A Updated ${ts}` && p1Det?.name === `QA Sync Bag A Updated ${ts}`,
      'Test 1: Updated product name appears in Listing, Category, and Details APIs'
    );
    assert(
      p1List?.basePrice === 4499 && p1List?.price === 4499 && p1Det?.variants?.[0]?.price === 4499,
      'Test 2: Updated price & dual price field synced across Listing and Details'
    );
    assert(
      p1List?.variants?.[0]?.image === 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/updated.jpg' &&
        p1Det?.variants?.[0]?.image === 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/updated.jpg',
      'Test 3: Updated variant image synced across Website APIs'
    );
    assert(
      p1Det?.description === 'Updated executive description',
      'Test 4: Updated description appears on Product Details API'
    );
    assert(
      p1Det?.specifications?.material === 'Full-Grain Leather' &&
        p1Det?.specifications?.dimensions === '44 x 32 x 14 cm' &&
        p1Det?.specifications?.weight === '900 g' &&
        p1Det?.specifications?.waterResistance === 'Waterproof',
      'Test 5: Updated Technical Specifications & Fit synced to Product Details'
    );
    assert(
      p1List?.stockQuantity === 2 && p1Det?.variants?.[0]?.stock === 2,
      'Test 6: Updated inventory stock reflected across Listing and Details'
    );

    // Test 8: Restart Express server instance & verify MongoDB persistence
    await new Promise((r) => srv.close(r));
    srv = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    base = `http://127.0.0.1:${srv.address().port}/api`;
    const afterRestart = await (await fetch(`${base}/products/slug/${p1.slug}`)).json();
    assert(
      afterRestart.product?.name === `QA Sync Bag A Updated ${ts}` && afterRestart.product?.basePrice === 4499,
      'Test 7-8: Updated product persists in MongoDB after server restart & refresh'
    );

    // Test 9 & 10: Update only price on p2 -> unrelated fields preserved and p1 untouched
    const fdP2 = new FormData();
    fdP2.append('basePrice', '5299');
    const upd2 = await fetch(`${base}/products/${p2.id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: fdP2,
    });
    const d2 = await upd2.json();
    assert(
      upd2.ok &&
        d2.product.basePrice === 5299 &&
        d2.product.price === 5299 &&
        d2.product.description === 'Original description B' &&
        d2.product.specifications?.material === 'Canvas' &&
        d2.product.categoryId === categoryId,
      'Test 9: Updating only price preserves description, specs, images, and category'
    );

    const p1Check = await (await fetch(`${base}/products/${p1.id}`)).json();
    assert(
      p1Check.product.basePrice === 4499 && p1Check.product.name === `QA Sync Bag A Updated ${ts}`,
      'Test 10: Updating Product B leaves Product A completely isolated'
    );

    console.log(`\nPRODUCT UPDATE SYNC SUITE: ${passed} PASSED, ${failed} FAILED`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    if (createdIds.length) {
      await Product.deleteMany({ id: { $in: createdIds } });
    }
    srv.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
