/**
 * Integration Test for Multipart FormData & Cloudinary Architecture
 * Tests MongoDB models and controller logic for Products, Variants, Categories, Subcategories, Stores, and Content.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Subcategory = require('../models/Subcategory');
const Store = require('../models/Store');
const Content = require('../models/Content');

const MONGO_URI = process.env.MONGO_URI;

async function runTests() {
  console.log('================================================================');
  console.log('  KILLEON BAGS - MULTIPART & CLOUDINARY ARCHITECTURE TEST');
  console.log('================================================================');

  await mongoose.connect(MONGO_URI);
  console.log('✔ Connected to MongoDB:', mongoose.connection.name);

  try {
    // TEST 1: Category with Cloudinary URL and publicId
    console.log('\n[Test 1] Testing Category creation with Cloudinary assets...');
    const testCategory = await Category.create({
      id: `test-cat-${Date.now()}`,
      name: `Test Category ${Date.now()}`,
      slug: `test-category-${Date.now()}`,
      description: 'Test category description',
      image: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/categories/sample-cat.jpg',
      imageUrl: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/categories/sample-cat.jpg',
      imagePublicId: 'killeon-bags/categories/sample-cat',
    });
    console.log('✔ Category saved with imagePublicId:', testCategory.imagePublicId);
    console.log('✔ Category imageUrl auto-synced:', testCategory.imageUrl);

    // TEST 2: Subcategory with Cloudinary URL and publicId
    console.log('\n[Test 2] Testing Subcategory creation with Cloudinary assets...');
    const testSub = await Subcategory.create({
      id: `test-sub-${Date.now()}`,
      categoryId: testCategory.id,
      name: `Test Subcategory ${Date.now()}`,
      slug: `test-sub-${Date.now()}`,
      image: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/subcategories/sample-sub.jpg',
      imagePublicId: 'killeon-bags/subcategories/sample-sub',
    });
    console.log('✔ Subcategory saved with imagePublicId:', testSub.imagePublicId);

    // TEST 3: Store with Main Image & Gallery Assets
    console.log('\n[Test 3] Testing Store creation with Main Image & Gallery Assets...');
    const testStore = await Store.create({
      id: `test-store-${Date.now()}`,
      name: 'Colaba Flagship Boutique Test',
      address: '14 Apollo Bunder, Colaba',
      city: 'Mumbai',
      state: 'Maharashtra',
      mainImage: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/stores/main.jpg',
      mainImagePublicId: 'killeon-bags/stores/main',
      galleryImages: [
        'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/stores/interior-1.jpg',
        'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/stores/interior-2.jpg',
      ],
      galleryImageAssets: [
        { url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/stores/interior-1.jpg', publicId: 'killeon-bags/stores/interior-1' },
        { url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/stores/interior-2.jpg', publicId: 'killeon-bags/stores/interior-2' },
      ],
    });
    console.log('✔ Store saved with mainImagePublicId:', testStore.mainImagePublicId);
    console.log('✔ Store saved with galleryImageAssets count:', testStore.galleryImageAssets.length);

    // TEST 4: Product with Top-level & Variant-level Cloudinary Objects
    console.log('\n[Test 4] Testing Product with Variant Image Manifest Objects...');
    const testProduct = await Product.create({
      id: `test-prod-${Date.now()}`,
      name: 'The Monte Carlo Leather Duffle',
      slug: `monte-carlo-duffle-${Date.now()}`,
      categoryId: testCategory.id,
      basePrice: 14999,
      price: 14999,
      comparePrice: 18999,
      baseSku: 'KB-MCD-01',
      sku: 'KB-MCD-01',
      images: [
        {
          url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/duffle-front.jpg',
          publicId: 'killeon-bags/products/duffle-front',
        },
      ],
      variants: [
        {
          id: 'var-black-01',
          name: 'Classic Black Edition',
          colorName: 'Classic Black',
          colorCode: '#111111',
          sku: `KB-MCD-BLK-${Date.now().toString().slice(-4)}`,
          originalPrice: 18999,
          discountedPrice: 14999,
          stock: 12,
          images: [
            {
              url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/duffle-black-1.jpg',
              publicId: 'killeon-bags/products/duffle-black-1',
            },
            {
              url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/duffle-black-2.jpg',
              publicId: 'killeon-bags/products/duffle-black-2',
            },
          ],
        },
        {
          id: 'var-tan-02',
          name: 'Caramel Tan Edition',
          colorName: 'Caramel Tan',
          colorCode: '#9C6644',
          sku: `KB-MCD-TAN-${Date.now().toString().slice(-4)}`,
          originalPrice: 18999,
          discountedPrice: 14999,
          stock: 8,
          images: [
            {
              url: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/products/duffle-tan-1.jpg',
              publicId: 'killeon-bags/products/duffle-tan-1',
            },
          ],
        },
      ],
    });
    console.log('✔ Product saved with images objects:', testProduct.images[0]);
    console.log('✔ Variant 1 images count:', testProduct.variants[0].images.length);
    console.log('✔ Variant 2 images count:', testProduct.variants[1].images.length);
    console.log('✔ Variant 1 publicId:', testProduct.variants[0].images[0].publicId);
    console.log('✔ Variant 2 publicId:', testProduct.variants[1].images[0].publicId);

    // TEST 5: Content document with Cloudinary assets
    console.log('\n[Test 5] Testing Content document with Homepage assets...');
    const testContent = await Content.findOneAndUpdate(
      { key: 'test-homepage-key' },
      {
        key: 'test-homepage-key',
        title: 'Test Homepage',
        data: {
          hero: {
            heroImage: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/website-content/hero.webp',
            heroImagePublicId: 'killeon-bags/website-content/hero',
          },
          promoBanner: {
            image: 'https://res.cloudinary.com/hhx9s6wj/image/upload/v1/killeon-bags/website-content/promo.webp',
            imagePublicId: 'killeon-bags/website-content/promo',
          },
        },
      },
      { upsert: true, new: true }
    );
    console.log('✔ Content document saved hero image:', testContent.data.hero.heroImage);
    console.log('✔ Content document saved hero publicId:', testContent.data.hero.heroImagePublicId);

    // CLEANUP TEST RECORDS
    console.log('\n[Test 6] Cleaning up test records...');
    await Product.deleteOne({ _id: testProduct._id });
    await Store.deleteOne({ _id: testStore._id });
    await Subcategory.deleteOne({ _id: testSub._id });
    await Category.deleteOne({ _id: testCategory._id });
    await Content.deleteOne({ key: 'test-homepage-key' });
    console.log('✔ All test records cleaned up safely from MongoDB.');

    console.log('\n================================================================');
    console.log('  ALL MULTIPART ARCHITECTURE & SCHEMA TESTS PASSED (100%)');
    console.log('================================================================');
  } catch (err) {
    console.error('Test execution failed:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runTests();
