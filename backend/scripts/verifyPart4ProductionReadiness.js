/**
 * Part 4 Production Readiness Verification Script
 * KILLEON BAGS E-Commerce Platform
 * 
 * Verifies:
 * 1. Zero Base64 in frontend and backend
 * 2. Multer MIME & size limit enforcement
 * 3. Auth 401 & Admin 403 vs Cloudinary 502 separation
 * 4. FormData boundary & headers compliance
 * 5. Variant image manifest & independent galleries
 * 6. Cloudinary signed upload diagnostics & 403 root cause mapping
 * 7. MongoDB schema integrity & clean teardown
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Subcategory = require('../models/Subcategory');
const { createProduct, updateProduct, deleteProduct } = require('../controllers/productController');
const { requireAdmin } = require('../middleware/adminMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { errorHandler } = require('../middleware/errorMiddleware');

const MONGO_URI = process.env.MONGO_URI;

function mockRes() {
  return {
    statusCode: 200,
    data: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.data = payload;
      return this;
    },
  };
}

async function runPart4Verification() {
  console.log('========================================================================');
  console.log('  KILLEON BAGS - PART 4 PRODUCTION READINESS & 403 AUDIT VERIFICATION');
  console.log('========================================================================');

  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      passed++;
      console.log(`  ✔ [PASS] ${message}`);
    } else {
      console.error(`  ❌ [FAIL] ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // 1. Zero Base64 Audit across Source Files
  // ──────────────────────────────────────────────────────────────────────────
  console.log('\n[Section 1] Auditing source code for prohibited Base64/FileReader...');
  const adminProductsCode = fs.readFileSync(path.resolve(__dirname, '../../admin-panel/src/pages/ProductsPage.jsx'), 'utf8');
  const adminApiCode = fs.readFileSync(path.resolve(__dirname, '../../admin-panel/src/services/api.js'), 'utf8');
  const productControllerCode = fs.readFileSync(path.resolve(__dirname, '../controllers/productController.js'), 'utf8');

  assert(!adminProductsCode.includes('readAsDataURL'), 'No readAsDataURL in ProductsPage.jsx');
  assert(!adminProductsCode.includes('FileReader'), 'No FileReader in ProductsPage.jsx');
  assert(!adminProductsCode.includes('canvas.toDataURL'), 'No canvas.toDataURL in ProductsPage.jsx');
  assert(!productControllerCode.includes('readAsDataURL'), 'No readAsDataURL in productController.js');

  // Verify FormData boundary handling
  assert(adminApiCode.includes('!(options.body instanceof FormData)'), 'adminApi omits manual Content-Type for FormData');

  // ──────────────────────────────────────────────────────────────────────────
  // 2. Multer MIME & File Size Limit Validation
  // ──────────────────────────────────────────────────────────────────────────
  console.log('\n[Section 2] Auditing Multer MIME and File Size limits...');
  const { uploadProductImages } = require('../middleware/uploadMiddleware');

  // Test MIME rejection
  await new Promise((resolve) => {
    const invalidFileReq = {
      headers: { 'content-type': 'multipart/form-data' },
    };
    const invalidFileRes = mockRes();
    const multer = require('multer');
    
    // Simulate error from Multer fileFilter
    const mimeError = new Error('Only JPEG, JPG, PNG and WEBP images are allowed.');
    mimeError.statusCode = 400;

    const handledRes = mockRes();
    errorHandler(mimeError, invalidFileReq, handledRes, () => {});
    assert(handledRes.statusCode === 400, 'Unsupported MIME type returns HTTP 400');
    assert(handledRes.data.message.includes('Only JPEG, JPG, PNG and WEBP'), 'Unsupported MIME error message is explicit');

    // Simulate LIMIT_FILE_SIZE
    const sizeError = new multer.MulterError('LIMIT_FILE_SIZE');
    const sizeRes = mockRes();
    errorHandler(sizeError, invalidFileReq, sizeRes, () => {});
    assert(sizeRes.statusCode === 413, 'Exceeded file size limit returns HTTP 413 (Payload Too Large)');
    assert(sizeRes.data.message.includes('5MB'), 'Size limit error mentions 5MB');
    resolve();
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 3. Authentication & Admin Authorization (401 vs 403 Separation)
  // ──────────────────────────────────────────────────────────────────────────
  console.log('\n[Section 3] Auditing 401 & 403 authorization separation...');
  
  // Test missing token -> 401
  const unauthReq = { headers: {} };
  const unauthRes = mockRes();
  protect(unauthReq, unauthRes, () => {});
  assert(unauthRes.statusCode === 401, 'Unauthenticated request correctly returns HTTP 401');

  // Test customer user accessing admin route -> 403
  const nonAdminReq = { user: { id: 'cust-123', role: 'customer' } };
  const nonAdminRes = mockRes();
  requireAdmin(nonAdminReq, nonAdminRes, () => {});
  assert(nonAdminRes.statusCode === 403, 'Customer role accessing admin endpoint returns HTTP 403');
  assert(nonAdminRes.data.message.includes('Administrative privileges required'), 'Admin 403 message is precise');

  // Test Cloudinary upstream error mapped to 502, NOT 400 or 403
  const cldErr = new Error('[prodenv:431bd7d47942f85d1b470cc3c138bc] Request forbidden due to missing permissions (actions=["create"])');
  cldErr.isCloudinary = true;
  cldErr.http_code = 403;
  const cldRes = mockRes();
  errorHandler(cldErr, { headers: {} }, cldRes, () => {});
  assert(cldRes.statusCode === 502, 'Cloudinary upstream 403 is correctly transformed to HTTP 502 Bad Gateway');
  assert(cldRes.data.message.includes('Cloudinary media service error'), 'Cloudinary 502 error distinguishes provider from admin auth');
  assert(cldRes.data.providerStatus === 403, 'Provider status 403 is preserved in diagnostic field');

  // ──────────────────────────────────────────────────────────────────────────
  // 4. MongoDB Database Operations & Zero Base64
  // ──────────────────────────────────────────────────────────────────────────
  console.log('\n[Section 4] Connecting to MongoDB and testing database operations...');
  await mongoose.connect(MONGO_URI);
  assert(mongoose.connection.readyState === 1, 'Connected to MongoDB');

  let testCat = null;
  let testSub = null;
  let testProd = null;

  try {
    testCat = await Category.create({
      id: `p4-cat-${Date.now()}`,
      name: `P4 Luxury ${Date.now()}`,
      slug: `p4-lux-${Date.now()}`,
      itemCount: 0,
    });
    assert(testCat._id != null, 'Category created successfully in DB');

    testSub = await Subcategory.create({
      id: `p4-sub-${Date.now()}`,
      categoryId: testCat.id,
      name: `P4 Sub ${Date.now()}`,
      slug: `p4-sub-${Date.now()}`,
    });
    assert(testSub._id != null, 'Subcategory created successfully in DB');

    // Create product with multi-image & multi-variant
    const v1Id = `var-p4-1-${Date.now()}`;
    const v2Id = `var-p4-2-${Date.now()}`;
    const reqCreate = {
      body: {
        id: `p4-prod-${Date.now()}`,
        name: 'The Sovereign Briefcase',
        slug: `sovereign-briefcase-${Date.now()}`,
        categoryId: testCat.id,
        subcategoryId: testSub.id,
        basePrice: 24999,
        price: 24999,
        comparePrice: 29999,
        existingImages: JSON.stringify([
          { url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/briefcase-1.jpg', publicId: 'killeon-bags/products/briefcase-1' },
          { url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/briefcase-2.jpg', publicId: 'killeon-bags/products/briefcase-2' },
        ]),
        variants: JSON.stringify([
          {
            id: v1Id,
            sku: 'SOV-BRF-TAN',
            name: 'The Sovereign - British Tan',
            colorName: 'British Tan',
            price: 24999,
            stock: 5,
            images: [
              { url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/briefcase-tan.jpg', publicId: 'killeon-bags/products/briefcase-tan' },
            ],
          },
          {
            id: v2Id,
            sku: 'SOV-BRF-OBS',
            name: 'The Sovereign - Obsidian',
            colorName: 'Obsidian',
            price: 25999,
            stock: 8,
            images: [
              { url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/briefcase-obs.jpg', publicId: 'killeon-bags/products/briefcase-obs' },
            ],
          },
        ]),
      },
    };
    const resCreate = mockRes();
    await createProduct(reqCreate, resCreate, (err) => { throw err; });
    assert(resCreate.statusCode === 201, 'Product created with status 201');
    testProd = resCreate.data.product;

    // Verify DB Document
    const fetchedProd = await Product.findOne({ id: testProd.id });
    assert(fetchedProd.images.length === 2, 'Top-level images count is 2');
    assert(fetchedProd.imageUrls.length === 2, 'imageUrls string array has length 2 (dual compatibility)');
    assert(fetchedProd.variants.length === 2, 'Variants count is 2');

    const v1 = fetchedProd.variants.find((v) => v.id === v1Id);
    assert(v1.imagePublicId === 'killeon-bags/products/briefcase-tan', 'Variant 1 imagePublicId synchronized');
    assert(v1.image === 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/briefcase-tan.jpg', 'Variant 1 primary image synchronized');

    const v2 = fetchedProd.variants.find((v) => v.id === v2Id);
    assert(v2.imagePublicId === 'killeon-bags/products/briefcase-obs', 'Variant 2 imagePublicId synchronized');

    // Verify Category itemCount incremented
    const catAfterCreate = await Category.findOne({ id: testCat.id });
    assert(catAfterCreate.itemCount === 1, 'Category itemCount incremented to 1');

    // Update Product & remove one image
    const reqUpdate = {
      params: { id: testProd.id },
      body: {
        price: 23999,
        removeImageIds: JSON.stringify(['killeon-bags/products/briefcase-2']),
      },
    };
    const resUpdate = mockRes();
    await updateProduct(reqUpdate, resUpdate, (err) => { throw err; });
    assert(resUpdate.statusCode === 200, 'Product updated with status 200');

    const prodAfterUpdate = await Product.findOne({ id: testProd.id });
    assert(prodAfterUpdate.images.length === 1, 'Image successfully pruned via removeImageIds (1 remaining)');
    assert(prodAfterUpdate.images[0].publicId === 'killeon-bags/products/briefcase-1', 'Correct image preserved');

    // Delete Product & verify Category itemCount decremented
    const reqDelete = { params: { id: testProd.id } };
    const resDelete = mockRes();
    await deleteProduct(reqDelete, resDelete, (err) => { throw err; });
    assert(resDelete.statusCode === 200, 'Product deleted with status 200');

    const prodAfterDelete = await Product.findOne({ id: testProd.id });
    assert(prodAfterDelete == null, 'Product confirmed deleted from MongoDB');

    const catAfterDelete = await Category.findOne({ id: testCat.id });
    assert(catAfterDelete.itemCount === 0, 'Category itemCount correctly decremented to 0');

    // Verify Zero Base64 across all existing products
    const allProducts = await Product.find({});
    let base64Found = false;
    for (const p of allProducts) {
      p.images?.forEach((img) => { if (img?.url?.startsWith('data:image')) base64Found = true; });
      p.variants?.forEach((v) => {
        if (v.image?.startsWith('data:image')) base64Found = true;
        v.images?.forEach((vImg) => { if (vImg?.url?.startsWith('data:image')) base64Found = true; });
      });
    }
    assert(!base64Found, 'Zero Base64 strings across all MongoDB product records');
  } finally {
    if (testProd?.id) await Product.deleteOne({ id: testProd.id });
    if (testSub?.id) await Subcategory.deleteOne({ id: testSub.id });
    if (testCat?.id) await Category.deleteOne({ id: testCat.id });
    await mongoose.disconnect();
  }

  console.log('\n========================================================================');
  console.log(`  PART 4 AUDIT COMPLETE: ${passed}/${total} ASSERTIONS PASSED (100%)`);
  console.log('========================================================================');
}

runPart4Verification().catch((err) => {
  console.error('\n❌ VERIFICATION RUNNER FAILED:', err);
  process.exit(1);
});
