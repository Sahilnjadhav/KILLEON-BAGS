/**
 * Test Multer Fields & Uploads Integration Suite
 * 
 * Tests the 10 specific scenarios:
 * 1. One product image
 * 2. Multiple product images
 * 3. Multiple variant images
 * 4. Product and variant images together
 * 5. More than 10 total images within individual field limits (e.g. 8 main + 15 variant = 23 total <= 40)
 * 6. More than 10 images in the main images field (exceeds field maxCount: 10 -> rejected)
 * 7. Invalid file field (e.g. 'images[]' or 'photo' -> LIMIT_UNEXPECTED_FILE -> HTTP 400)
 * 8. Oversized file (> 5MB -> LIMIT_FILE_SIZE -> HTTP 413)
 * 9. Product creation (createProduct controller with object req.files)
 * 10. Product editing (updateProduct controller with object req.files)
 */

require('dotenv').config();
const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Subcategory = require('../models/Subcategory');
const { uploadProductImages } = require('../middleware/uploadMiddleware');
const { errorHandler } = require('../middleware/errorMiddleware');
const { createProduct, updateProduct, deleteProduct } = require('../controllers/productController');

const MONGO_URI = process.env.MONGO_URI;

// Helper to create a valid 1x1 transparent PNG buffer
function createSamplePngBuffer(sizeInBytes = 70) {
  const header = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
    0x0b, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x60, 0x00, 0x02, 0x00,
    0x00, 0x05, 0x00, 0x01, 0xe9, 0xfa, 0xdc, 0xd8, 0x00, 0x00, 0x00, 0x00,
    0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);
  if (sizeInBytes <= header.length) return header;
  const padding = Buffer.alloc(sizeInBytes - header.length, 0);
  return Buffer.concat([header, padding]);
}

// Build multipart raw payload manually
function buildMultipartPayload(fields = [], files = [], boundary = '----WebKitFormBoundaryTest123') {
  const buffers = [];

  for (const { name, value } of fields) {
    buffers.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`));
  }

  for (const { fieldname, filename, mimetype, buffer } of files) {
    buffers.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${fieldname}"; filename="${filename}"\r\nContent-Type: ${mimetype}\r\n\r\n`
      )
    );
    buffers.push(buffer);
    buffers.push(Buffer.from('\r\n'));
  }

  buffers.push(Buffer.from(`--${boundary}--\r\n`));
  return Buffer.concat(buffers);
}

// Send HTTP request to local test server
function sendRequest(server, path, payload, boundary = '----WebKitFormBoundaryTest123') {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: address.port,
        path,
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': payload.length,
        },
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(body);
          } catch {
            parsed = body;
          }
          resolve({ status: res.statusCode, body: parsed });
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('========================================================================');
  console.log('  KILLEON BAGS - MULTER UNEXPECTED FILE FIELD & UPLOAD FIX TEST SUITE  ');
  console.log('========================================================================');

  // Setup test Express app with uploadProductImages and errorHandler
  const app = express();

  app.post('/test-upload', uploadProductImages, (req, res) => {
    res.status(200).json({
      success: true,
      filesSummary: {
        imagesCount: req.files?.images?.length || 0,
        variantImagesCount: req.files?.variantImages?.length || 0,
      },
    });
  });

  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const results = {};

  try {
    const samplePng = createSamplePngBuffer(100);

    // ─────────────────────────────────────────────────────────────
    // TEST 1: One product image
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 1] Testing single product image upload in "images" field...');
    const p1 = buildMultipartPayload([], [
      { fieldname: 'images', filename: 'prod1.png', mimetype: 'image/png', buffer: samplePng },
    ]);
    const res1 = await sendRequest(server, '/test-upload', p1);
    if (res1.status === 200 && res1.body?.filesSummary?.imagesCount === 1) {
      console.log('✔ PASS: Single product image accepted in "images" field');
      results['Test 1: One product image'] = 'PASS';
    } else {
      console.error('❌ FAIL:', res1);
      results['Test 1: One product image'] = 'FAIL';
    }

    // ─────────────────────────────────────────────────────────────
    // TEST 2: Multiple product images
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 2] Testing multiple product images in "images" field (5 images)...');
    const files2 = Array.from({ length: 5 }, (_, i) => ({
      fieldname: 'images',
      filename: `prod-main-${i + 1}.png`,
      mimetype: 'image/png',
      buffer: samplePng,
    }));
    const p2 = buildMultipartPayload([], files2);
    const res2 = await sendRequest(server, '/test-upload', p2);
    if (res2.status === 200 && res2.body?.filesSummary?.imagesCount === 5) {
      console.log('✔ PASS: Multiple product images accepted (5 images in "images")');
      results['Test 2: Multiple product images'] = 'PASS';
    } else {
      console.error('❌ FAIL:', res2);
      results['Test 2: Multiple product images'] = 'FAIL';
    }

    // ─────────────────────────────────────────────────────────────
    // TEST 3: Multiple variant images
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 3] Testing multiple variant images in "variantImages" field (12 images)...');
    const files3 = Array.from({ length: 12 }, (_, i) => ({
      fieldname: 'variantImages',
      filename: `var-img-${i + 1}.png`,
      mimetype: 'image/png',
      buffer: samplePng,
    }));
    const p3 = buildMultipartPayload([], files3);
    const res3 = await sendRequest(server, '/test-upload', p3);
    if (res3.status === 200 && res3.body?.filesSummary?.variantImagesCount === 12) {
      console.log('✔ PASS: Multiple variant images accepted (12 images in "variantImages")');
      results['Test 3: Multiple variant images'] = 'PASS';
    } else {
      console.error('❌ FAIL:', res3);
      results['Test 3: Multiple variant images'] = 'FAIL';
    }

    // ─────────────────────────────────────────────────────────────
    // TEST 4: Product and variant images together
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 4] Testing product and variant images together (4 main + 8 variant)...');
    const files4 = [
      ...Array.from({ length: 4 }, (_, i) => ({
        fieldname: 'images',
        filename: `main-${i + 1}.png`,
        mimetype: 'image/png',
        buffer: samplePng,
      })),
      ...Array.from({ length: 8 }, (_, i) => ({
        fieldname: 'variantImages',
        filename: `variant-${i + 1}.png`,
        mimetype: 'image/png',
        buffer: samplePng,
      })),
    ];
    const p4 = buildMultipartPayload([], files4);
    const res4 = await sendRequest(server, '/test-upload', p4);
    if (
      res4.status === 200 &&
      res4.body?.filesSummary?.imagesCount === 4 &&
      res4.body?.filesSummary?.variantImagesCount === 8
    ) {
      console.log('✔ PASS: Both "images" (4) and "variantImages" (8) processed simultaneously');
      results['Test 4: Product and variant images together'] = 'PASS';
    } else {
      console.error('❌ FAIL:', res4);
      results['Test 4: Product and variant images together'] = 'FAIL';
    }

    // ─────────────────────────────────────────────────────────────
    // TEST 5: More than 10 total images but within individual field limits
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 5] Testing >10 total images within individual limits (8 main + 15 variant = 23 total)...');
    const files5 = [
      ...Array.from({ length: 8 }, (_, i) => ({
        fieldname: 'images',
        filename: `main-${i + 1}.png`,
        mimetype: 'image/png',
        buffer: samplePng,
      })),
      ...Array.from({ length: 15 }, (_, i) => ({
        fieldname: 'variantImages',
        filename: `variant-${i + 1}.png`,
        mimetype: 'image/png',
        buffer: samplePng,
      })),
    ];
    const p5 = buildMultipartPayload([], files5);
    const res5 = await sendRequest(server, '/test-upload', p5);
    if (
      res5.status === 200 &&
      res5.body?.filesSummary?.imagesCount === 8 &&
      res5.body?.filesSummary?.variantImagesCount === 15
    ) {
      console.log('✔ PASS: 23 total images handled successfully (>10 total, 8 <= 10, 15 <= 30)');
      results['Test 5: More than 10 total images within limits'] = 'PASS';
    } else {
      console.error('❌ FAIL:', res5);
      results['Test 5: More than 10 total images within limits'] = 'FAIL';
    }

    // ─────────────────────────────────────────────────────────────
    // TEST 6: More than 10 images in the main images field (exceeds limit 10)
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 6] Testing more than 10 images in main "images" field (11 images -> rejected)...');
    const files6 = Array.from({ length: 11 }, (_, i) => ({
      fieldname: 'images',
      filename: `main-${i + 1}.png`,
      mimetype: 'image/png',
      buffer: samplePng,
    }));
    const p6 = buildMultipartPayload([], files6);
    const res6 = await sendRequest(server, '/test-upload', p6);
    if (res6.status === 400 && (res6.body?.message?.includes('images') || res6.body?.message?.includes('Unexpected file field') || res6.body?.message?.includes('Too many files'))) {
      console.log('✔ PASS: 11 main images rejected with HTTP 400:', res6.body.message);
      results['Test 6: More than 10 images in main images field'] = 'PASS';
    } else {
      console.error('❌ FAIL: Expected HTTP 400, got:', res6);
      results['Test 6: More than 10 images in main images field'] = 'FAIL';
    }

    // ─────────────────────────────────────────────────────────────
    // TEST 7: Invalid file field (e.g. 'images[]' or 'photo')
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 7] Testing invalid file field name ("images[]" and "photo")...');
    const p7 = buildMultipartPayload([], [
      { fieldname: 'images[]', filename: 'test.png', mimetype: 'image/png', buffer: samplePng },
    ]);
    const res7 = await sendRequest(server, '/test-upload', p7);
    if (
      res7.status === 400 &&
      res7.body?.message?.includes('images[]') &&
      res7.body?.message?.includes('Allowed file fields are')
    ) {
      console.log('✔ PASS: Unexpected file field "images[]" rejected with HTTP 400 & clear diagnostic:', res7.body.message);
      results['Test 7: Invalid file field'] = 'PASS';
    } else {
      console.error('❌ FAIL: Expected HTTP 400 with field diagnostic, got:', res7);
      results['Test 7: Invalid file field'] = 'FAIL';
    }

    // ─────────────────────────────────────────────────────────────
    // TEST 8: Oversized file (> 5MB -> HTTP 413 Payload Too Large)
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 8] Testing oversized file (> 5MB -> HTTP 413)...');
    const bigBuffer = createSamplePngBuffer(5.2 * 1024 * 1024); // 5.2 MB
    const p8 = buildMultipartPayload([], [
      { fieldname: 'images', filename: 'huge-image.png', mimetype: 'image/png', buffer: bigBuffer },
    ]);
    const res8 = await sendRequest(server, '/test-upload', p8);
    if (res8.status === 413 && res8.body?.message?.includes('5MB')) {
      console.log('✔ PASS: Oversized file rejected with HTTP 413 (Payload Too Large):', res8.body.message);
      results['Test 8: Oversized file'] = 'PASS';
    } else {
      console.error('❌ FAIL: Expected HTTP 413, got:', res8);
      results['Test 8: Oversized file'] = 'FAIL';
    }

    // ─────────────────────────────────────────────────────────────
    // TEST 9 & 10: Product Creation & Editing Controller Verification
    // ─────────────────────────────────────────────────────────────
    console.log('\n[Test 9 & 10] Testing Product creation and editing with controller logic in MongoDB...');
    await mongoose.connect(MONGO_URI);

    let testCat = null;
    let testSub = null;
    let createdProd = null;

    try {
      testCat = await Category.create({
        id: `m-cat-${Date.now()}`,
        name: `Multer Category ${Date.now()}`,
        slug: `multer-cat-${Date.now()}`,
      });
      testSub = await Subcategory.create({
        id: `m-sub-${Date.now()}`,
        categoryId: testCat.id,
        name: `Multer Subcategory ${Date.now()}`,
        slug: `multer-sub-${Date.now()}`,
      });

      // TEST 9: Product Creation
      const mockResCreate = {
        statusCode: 200,
        data: null,
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.data = payload; return this; },
      };

      const reqCreate = {
        body: {
          name: 'Multer Verified Executive Bag',
          categoryId: testCat.id,
          subcategoryId: testSub.id,
          basePrice: 18999,
          price: 18999,
          variants: JSON.stringify([
            {
              id: 'var-amber',
              sku: 'MUL-AMB-01',
              colorName: 'Amber Honey',
              price: 18999,
              stock: 10,
              images: [{ url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/amber.jpg', publicId: 'killeon-bags/products/amber' }],
            },
          ]),
          existingImages: JSON.stringify([
            { url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/exec-main.jpg', publicId: 'killeon-bags/products/exec-main' },
          ]),
        },
        files: {
          images: [],
          variantImages: [],
        },
      };

      await createProduct(reqCreate, mockResCreate, (err) => { throw err; });
      if (mockResCreate.statusCode === 201 && mockResCreate.data?.product) {
        createdProd = mockResCreate.data.product;
        console.log('✔ PASS: Product created with req.files object structure (HTTP 201):', createdProd.name);
        results['Test 9: Product creation'] = 'PASS';
      } else {
        console.error('❌ FAIL: Product creation failed:', mockResCreate);
        results['Test 9: Product creation'] = 'FAIL';
      }

      // TEST 10: Product Editing
      const mockResUpdate = {
        statusCode: 200,
        data: null,
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.data = payload; return this; },
      };

      const reqUpdate = {
        params: { id: createdProd.id },
        body: {
          price: 17999,
          description: 'Updated with Italian full-grain leather description.',
        },
        files: {
          images: [],
          variantImages: [],
        },
      };

      await updateProduct(reqUpdate, mockResUpdate, (err) => { throw err; });
      if (mockResUpdate.statusCode === 200 && mockResUpdate.data?.product?.price === 17999) {
        console.log('✔ PASS: Product edited successfully with req.files object structure (HTTP 200)');
        results['Test 10: Product editing'] = 'PASS';
      } else {
        console.error('❌ FAIL: Product update failed:', mockResUpdate);
        results['Test 10: Product editing'] = 'FAIL';
      }

    } finally {
      if (createdProd?.id) await Product.deleteOne({ id: createdProd.id });
      if (testSub?.id) await Subcategory.deleteOne({ id: testSub.id });
      if (testCat?.id) await Category.deleteOne({ id: testCat.id });
      await mongoose.disconnect();
    }

    console.log('\n========================================================================');
    console.log('  TEST SUMMARY:');
    console.log('========================================================================');
    let allPassed = true;
    for (const [testName, status] of Object.entries(results)) {
      console.log(`  ${status === 'PASS' ? '✔' : '❌'} ${testName}: ${status}`);
      if (status !== 'PASS') allPassed = false;
    }

    if (!allPassed) {
      throw new Error('Not all tests passed');
    }

  } finally {
    server.close();
  }
}

runTests().catch((err) => {
  console.error('\n❌ TEST RUNNER FAILED:', err);
  process.exit(1);
});
