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

const ALL_14_SPECS = {
  material: 'Full-Grain Vegan Leather',
  dimensions: '42 cm x 14 cm x 30 cm',
  weight: '920 g',
  capacity: '22 Litres',
  laptopCompatibility: 'Up to 15.6" Laptop',
  compartments: '3 Main Compartments',
  pockets: '7 Pockets (3 exterior, 4 interior)',
  closureType: 'YKK Zip',
  strapType: 'Detachable Shoulder Strap',
  handleType: 'Leather Wrapped Handle',
  waterResistance: 'Water Resistant',
  suitableFor: 'Office, Travel',
  carryingStyle: 'Single Shoulder',
  additionalSpecs: 'RFID-blocking pocket, padded laptop sleeve, trolley pass-through',
};

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${srv.address().port}/api`;
  const ts = Date.now();
  let createdProductId = null;

  try {
    // Login admin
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

    const firstCat = await Category.findOne().lean();
    const categoryId = firstCat?.id || 'cat-1';

    // 1. Create new product via multipart FormData with all 14 specification fields
    const fdCreate = new FormData();
    fdCreate.append('name', `QA Specs Briefcase ${ts}`);
    fdCreate.append('categoryId', categoryId);
    fdCreate.append('basePrice', '4999');
    fdCreate.append('baseSku', `QA-SPEC-${ts}`);
    fdCreate.append('description', 'QA specifications test product');
    fdCreate.append('status', 'active');
    fdCreate.append('specifications', JSON.stringify(ALL_14_SPECS));
    fdCreate.append(
      'variants',
      JSON.stringify([
        {
          id: `var-spec-${ts}`,
          sku: `QA-SPEC-${ts}-BLK`,
          name: 'Classic Black',
          colorName: 'Classic Black',
          colorCode: '#111111',
          price: 4999,
          stock: 8,
          images: [{ url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/qa.jpg', publicId: '' }],
          image: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/qa.jpg',
        },
      ])
    );

    const createRes = await fetch(`${base}/products`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: fdCreate,
    });
    const createData = await createRes.json();
    assert(createRes.status === 201 && Boolean(createData.product), '1. Created new product with all 14 specification fields (HTTP 201)');
    createdProductId = createData.product.id;

    // 2. Verify all 14 fields saved in MongoDB
    const dbDoc = await Product.findOne({ id: createdProductId }).lean();
    const allSaved = Object.entries(ALL_14_SPECS).every(([k, v]) => dbDoc?.specifications?.[k] === v);
    assert(allSaved, '2. All 14 specification fields saved accurately in MongoDB');

    // 3 & 4. Retrieve product (Edit / Customer Website slug endpoint) and verify all 14 fields return
    const getRes = await fetch(`${base}/products/${createdProductId}`);
    const getData = await getRes.json();
    const allReturned = Object.entries(ALL_14_SPECS).every(([k, v]) => getData?.product?.specifications?.[k] === v);
    const slugRes = await fetch(`${base}/products/slug/${createData.product.slug}`);
    const slugData = await slugRes.json();
    assert(
      getRes.ok &&
        allReturned &&
        slugRes.ok &&
        slugData?.product?.specifications?.additionalSpecifications === ALL_14_SPECS.additionalSpecs,
      '3-4. GET /api/products/:id & /slug/:slug return all 14 fields including additionalSpecifications'
    );

    // 5 & 6. Update several specification values
    const updatedSpecs = {
      ...ALL_14_SPECS,
      material: '1000D Ballistic Nylon',
      capacity: '26 Litres',
      waterResistance: 'Waterproof',
    };
    const fdUpdate = new FormData();
    fdUpdate.append('specifications', JSON.stringify(updatedSpecs));

    const updRes = await fetch(`${base}/products/${createdProductId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: fdUpdate,
    });
    assert(updRes.ok, '5-6. Updated several specification fields via PUT /api/products/:id');

    // 7 & 8. Re-fetch (refresh simulation) and verify updated values
    const getRes2 = await fetch(`${base}/products/${createdProductId}`);
    const getData2 = await getRes2.json();
    assert(
      getData2.product.specifications.material === '1000D Ballistic Nylon' &&
        getData2.product.specifications.capacity === '26 Litres' &&
        getData2.product.specifications.waterResistance === 'Waterproof' &&
        getData2.product.specifications.closureType === 'YKK Zip',
      '7-8. Re-fetch confirms updated specification fields persisted'
    );

    // 9 & 10. Clear ONE specification field (laptopCompatibility) and verify only that field is cleared
    const clearedSpecs = { ...updatedSpecs, laptopCompatibility: '' };
    const fdClear = new FormData();
    fdClear.append('specifications', JSON.stringify(clearedSpecs));
    const clrRes = await fetch(`${base}/products/${createdProductId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: fdClear,
    });
    const clrData = await clrRes.json();
    assert(
      clrRes.ok &&
        clrData.product.specifications.laptopCompatibility === '' &&
        clrData.product.specifications.material === '1000D Ballistic Nylon' &&
        clrData.product.specifications.additionalSpecs === ALL_14_SPECS.additionalSpecs,
      '9-10. Clearing one specification field clears ONLY that field while preserving all others'
    );

    // 11 & 12. Update unrelated field (basePrice) without sending specifications -> specs unchanged
    const fdPrice = new FormData();
    fdPrice.append('basePrice', '5499');
    const priceRes = await fetch(`${base}/products/${createdProductId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      body: fdPrice,
    });
    const priceData = await priceRes.json();
    assert(
      priceRes.ok &&
        priceData.product.basePrice === 5499 &&
        priceData.product.specifications.material === '1000D Ballistic Nylon' &&
        priceData.product.specifications.waterResistance === 'Waterproof' &&
        priceData.product.specifications.laptopCompatibility === '',
      '11-12. Updating unrelated price field leaves all technical specifications intact'
    );

    console.log(`\nTECHNICAL SPECIFICATIONS SUITE: ${passed} PASSED, ${failed} FAILED`);
    if (failed > 0) process.exitCode = 1;
  } finally {
    if (createdProductId) {
      await Product.deleteOne({ id: createdProductId });
    }
    srv.close();
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
