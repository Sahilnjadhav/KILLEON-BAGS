require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const {
  User,
  Category,
  Subcategory,
  Product,
  Order,
  Coupon,
  Offer,
  Store,
  Content,
  InventoryLog,
} = require('../models');

// Load demo data directly from admin-panel / user-website source files
const fs = require('fs');
const path = require('path');

const seedDatabase = async () => {
  try {
    console.log('[SeedData] Connecting to MongoDB...');
    await connectDB();

    console.log('[SeedData] Cleaning existing catalog, content, stores, and promotions...');
    await Category.deleteMany({});
    await Subcategory.deleteMany({});
    // Note: Product collection is not wiped during seeding to preserve dynamic admin products
    await Coupon.deleteMany({});
    await Offer.deleteMany({});
    await Store.deleteMany({});
    await Content.deleteMany({});
    await InventoryLog.deleteMany({});

    // 1. Seed Categories
    console.log('[SeedData] Seeding Categories...');
    const categoriesData = [
      {
        id: 'cat-1',
        name: 'Tote Bags',
        slug: 'tote-bags',
        description: 'Spacious, everyday luxury totes handcrafted from vegetable-tanned Italian leather with reinforced straps.',
        image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: true,
        isFeatured: true,
        order: 1,
      },
      {
        id: 'cat-2',
        name: 'Satchels',
        slug: 'satchels',
        description: 'Structured elegance with top handles, brass hardware, and removable leather crossbody straps.',
        image: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: true,
        isFeatured: true,
        order: 2,
      },
      {
        id: 'cat-3',
        name: 'Clutches',
        slug: 'clutches',
        description: 'Sophisticated evening clutches and sleek envelope pouches crafted for formal and cocktail occasions.',
        image: 'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: false,
        isFeatured: false,
        order: 3,
      },
      {
        id: 'cat-4',
        name: 'Crossbody Bags',
        slug: 'crossbody-bags',
        description: 'Compact hands-free silhouette with secure magnetic clasps and adjustable shoulder straps.',
        image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: true,
        isFeatured: true,
        order: 4,
      },
      {
        id: 'cat-5',
        name: 'Bucket Bags',
        slug: 'bucket-bags',
        description: 'Modern relaxed drawstring bucket bags featuring rich caramel and chocolate grain textures.',
        image: 'https://images.unsplash.com/photo-1591561954557-26941169b49e?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1591561954557-26941169b49e?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: false,
        isFeatured: false,
        order: 5,
      },
      {
        id: 'cat-6',
        name: 'Travel & Duffel',
        slug: 'travel-duffel',
        description: 'Weekend getaways and executive transit bags lined with waterproof ivory canvas and antique brass rivets.',
        image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: true,
        isFeatured: true,
        order: 6,
      },
      {
        id: 'cat-office-bags',
        name: 'Office Bags',
        slug: 'office-bags',
        description: 'Sleek executive briefcases and messenger bags tailored for the modern corporate professional.',
        image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: true,
        isFeatured: true,
        order: 7,
      },
      {
        id: 'cat-laptop-bags',
        name: 'Laptop Bags',
        slug: 'laptop-bags',
        description: 'Shockproof padded compartments engineered to secure 13" to 17" laptops, tablets and electronics.',
        image: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: true,
        isFeatured: true,
        order: 8,
      },
      {
        id: 'cat-backpacks',
        name: 'Backpacks',
        slug: 'backpacks',
        description: 'All-terrain adventure packs, rainproof executive daypacks, and modular multi-pocket carryalls.',
        image: 'https://images.unsplash.com/photo-1509762774605-f07235a08f1f?auto=format&fit=crop&w=800&q=80',
        imageUrl: 'https://images.unsplash.com/photo-1509762774605-f07235a08f1f?auto=format&fit=crop&w=800&q=80',
        status: 'active',
        featured: true,
        isFeatured: true,
        order: 9,
      },
    ];
    await Category.insertMany(categoriesData);

    // 2. Seed Subcategories
    console.log('[SeedData] Seeding Subcategories...');
    const subcategoriesData = [
      {
        id: 'sub-1',
        categoryId: 'cat-1',
        name: 'Work Totes',
        slug: 'work-totes',
        description: 'Structured totes with 15-inch padded laptop compartments and organizer slots.',
        image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
        status: 'active',
      },
      {
        id: 'sub-2',
        categoryId: 'cat-1',
        name: 'Canvas & Leather Totes',
        slug: 'canvas-leather-totes',
        description: 'Heavyweight ivory canvas bodies trimmed with chocolate bridle leather.',
        image: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80',
        status: 'active',
      },
      {
        id: 'sub-3',
        categoryId: 'cat-2',
        name: 'Structured Satchels',
        slug: 'structured-satchels',
        description: 'Rigid architectural silhouette with top brass buckle and key clasp.',
        image: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80',
        status: 'active',
      },
      {
        id: 'sub-4',
        categoryId: 'cat-2',
        name: 'Soft Frame Satchels',
        slug: 'soft-frame-satchels',
        description: 'Supple pebble leather frame bags with dual zip compartments.',
        image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80',
        status: 'active',
      },
      {
        id: 'sub-5',
        categoryId: 'cat-3',
        name: 'Evening Clutches',
        slug: 'evening-clutches',
        description: 'Polished hardcase clutches lined with champagne satin.',
        image: 'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?auto=format&fit=crop&w=800&q=80',
        status: 'active',
      },
      {
        id: 'sub-6',
        categoryId: 'cat-4',
        name: 'Camera & Saddle Crossbody',
        slug: 'camera-saddle-crossbody',
        description: 'Curved saddle bags and compact camera shapes with wide webbing straps.',
        image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80',
        status: 'active',
      },
      {
        id: 'sub-7',
        categoryId: 'cat-5',
        name: 'Drawstring Bucket Bags',
        slug: 'drawstring-bucket-bags',
        description: 'Cinched leather drawstring with gold-plated cord ends.',
        image: 'https://images.unsplash.com/photo-1591561954557-26941169b49e?auto=format&fit=crop&w=800&q=80',
        status: 'active',
      },
      {
        id: 'sub-8',
        categoryId: 'cat-6',
        name: 'Weekend Overnight Duffels',
        slug: 'weekend-overnight-duffels',
        description: 'Generous 45L duffels complying with aircraft cabin baggage dimensions.',
        image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
        status: 'active',
      },
    ];
    await Subcategory.insertMany(subcategoriesData);

    // 3. Seed Products - Disabled: all products are managed dynamically via Admin Panel
    console.log("[SeedData] Products are managed dynamically via Admin Panel.");
    const productsData = [];

    // 4. Seed Coupons
    console.log('[SeedData] Seeding Coupons...');
    const couponsData = [
      {
        code: 'KILLEON10',
        description: '10% off on all luxury bags (up to ₹1,000 off)',
        type: 'percentage',
        discountValue: 10,
        minOrderValue: 0,
        maxDiscountAmount: 1000,
        startDate: new Date('2026-01-01'),
        expiryDate: new Date('2027-12-31'),
        active: true,
        status: 'active',
        usageLimit: 1000,
      },
      {
        code: 'EXECUTIVE25',
        description: 'Flat 25% off on orders above ₹3,000 (up to ₹2,500 off)',
        type: 'percentage',
        discountValue: 25,
        minOrderValue: 3000,
        maxDiscountAmount: 2500,
        startDate: new Date('2026-01-01'),
        expiryDate: new Date('2027-12-31'),
        active: true,
        status: 'active',
        usageLimit: 500,
      },
      {
        code: 'FREESHIP',
        description: 'Complimentary door-to-door express shipping on all orders',
        type: 'free_shipping',
        discountValue: 0,
        minOrderValue: 0,
        startDate: new Date('2026-01-01'),
        expiryDate: new Date('2027-12-31'),
        active: true,
        status: 'active',
        usageLimit: 5000,
      },
    ];
    await Coupon.insertMany(couponsData);

    // 7. Seed Offers & QR Passes
    console.log('[SeedData] Seeding Offers & In-Store Passes...');
    const offersData = [
      {
        id: 'off-1',
        title: 'Festive Season Privilege',
        description: 'Complimentary 20% privilege deduction across our signature handcrafted leather collections.',
        code: 'FEST20',
        couponCode: 'FEST20',
        type: 'percent',
        value: 20,
        minOrder: 3000,
        minOrderValue: 3000,
        startDate: new Date('2026-10-01'),
        expiryDate: new Date('2027-12-31'),
        usageLimit: 500,
        status: 'active',
        isQrCard: false,
      },
      {
        id: 'qr-1',
        offerId: 'off-1',
        title: 'Colaba Boutique In-Store VIP Pass',
        description: 'Scan at our Colaba Flagship cash desk to redeem an immediate 20% festive privilege on in-store merchandise.',
        discountText: '20% OFF',
        minOrder: 3000,
        expiryDate: new Date('2027-12-31'),
        claimLimit: 200,
        claimsCount: 48,
        scanCount: 132,
        code: 'BOUTIQUE20',
        qrTargetUrl: 'https://killeonbags.com/offers/vip-boutique-20?code=BOUTIQUE20',
        status: 'active',
        isQrCard: true,
      },
    ];
    for (const off of offersData) {
      await Offer.create(off);
    }

    // 8. Seed Stores
    console.log('[SeedData] Seeding Stores...');
    const storesData = [
      {
        id: 'store-1',
        name: 'Killeon Bags — Colaba Flagship',
        isDemo: true,
        mainImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80',
        galleryImages: [
          'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=800&q=80',
        ],
        address: '14, Apollo Bunder Road, Opposite Gateway of India, Colaba',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400001',
        phone: '+91 22 2284 5500',
        email: 'colaba.boutique@killeonbags.com',
        openingHours: 'Mon – Sun: 10:30 AM – 9:00 PM',
        status: 'active',
        mapUrl: 'https://maps.google.com/?q=Colaba+Mumbai',
        coordinates: { lat: 18.922, lng: 72.8347 },
      },
      {
        id: 'store-2',
        name: 'Killeon Bags — Khan Market Boutique',
        isDemo: true,
        mainImage: 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=800&q=80',
        galleryImages: [],
        address: 'Shop 42-A, Middle Lane, Khan Market',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110003',
        phone: '+91 11 4175 6620',
        email: 'delhi.boutique@killeonbags.com',
        openingHours: 'Mon – Sat: 11:00 AM – 8:30 PM (Sun Closed)',
        status: 'active',
        mapUrl: 'https://maps.google.com/?q=Khan+Market+New+Delhi',
        coordinates: { lat: 28.5999, lng: 77.2272 },
      },
      {
        id: 'store-3',
        name: 'Killeon Bags — Indiranagar Studio',
        isDemo: true,
        mainImage: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80',
        galleryImages: [],
        address: '1084, 12th Main Road, HAL 2nd Stage, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038',
        phone: '+91 80 4123 9988',
        email: 'bengaluru.studio@killeonbags.com',
        openingHours: 'Tue – Sun: 10:30 AM – 8:30 PM (Mon Closed)',
        status: 'active',
        mapUrl: 'https://maps.google.com/?q=Indiranagar+Bengaluru',
        coordinates: { lat: 12.9784, lng: 77.6408 },
      },
    ];
    await Store.insertMany(storesData);

    // 9. Seed Content
    console.log('[SeedData] Seeding CMS Content & Settings...');
    const contentSections = [
      {
        key: 'settings',
        title: 'Global Settings',
        status: 'published',
        data: {
          brandName: 'KILLEON',
          brandDescriptor: 'BAGS',
          tagline: 'Precision Carry Goods: Handcrafted for Modern Executives & Nomads',
          currency: 'INR (₹)',
          currencySymbol: '₹',
          freeShippingThreshold: 1999,
          flatShippingFee: 199,
          enableCod: true,
          supportEmail: 'care@killeonbags.com',
          supportPhone: '+91 80000 12345',
          announcementBarText: 'Complimentary Pan-India Express Delivery on Orders Over ₹1,999 | Code: EXECUTIVE25',
          enableAnnouncementBar: true,
        },
      },
      {
        key: 'homepage',
        title: 'Homepage Content',
        status: 'published',
        data: {
          hero: {
            badgeText: 'EXECUTIVE & TECH CARRY GEAR 2026',
            heading: 'Engineered for Modern Executives & Nomads.',
            description: 'Discover precision-stitched briefcases, shockproof laptop backpacks, and weatherproof travel duffels.',
            primaryCtaText: 'Shop Now',
            primaryCtaLink: '/shop',
            heroImage: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1000&q=85',
          },
        },
      },
      {
        key: 'about',
        title: 'About Us',
        status: 'published',
        data: {
          subtitle: 'The Atelier Story',
          title: 'Precision Carry Goods: The Story of KILLEON',
          description: 'Engineered for corporate executives, digital nomads, and discerning travelers who demand both structural integrity and understated luxury.',
        },
      },
      {
        key: 'faqs',
        title: 'Frequently Asked Questions',
        status: 'published',
        data: [
          {
            category: 'Executive Briefcases & Laptop Bags',
            question: 'What laptop screen sizes do your briefcases accommodate?',
            answer: 'Our Executive Briefcase and Laptop Folio collections comfortably accommodate up to 16" laptops.',
          },
          {
            category: 'Shipping & Delivery',
            question: 'How long does delivery take across India?',
            answer: 'Metro cities receive dispatches within 2 to 4 business days via express courier.',
          },
        ],
      },
    ];

    for (const cs of contentSections) {
      await Content.create(cs);
    }

    console.log('\n[SeedData] Full demo database seeded successfully!');
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('[SeedData] Error seeding database:', error);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
};

seedDatabase();
