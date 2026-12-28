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
} = require('../models');

async function seedFullCatalog() {
  try {
    console.log('[SeedFullCatalog] Connecting to MongoDB...');
    await connectDB();

    // 1. Dynamic import from frontend data modules
    console.log('[SeedFullCatalog] Loading frontend datasets...');
    const adminData = await import('../../admin-panel/src/data/initialData.js');
    const userSeedData = await import('../../user-website/src/data/seedData.js');
    const storesData = await import('../../user-website/src/data/storesData.js');

    // 2. Ensure initial administrator exists
    for (const k of ['ADMIN_EMAIL', 'ADMIN_PASSWORD', 'ADMIN_NAME']) {
      if (!process.env[k] || !process.env[k].trim()) throw new Error(`Missing required environment variable: ${k}. See .env.example.`);
    }
    const adminEmail = (process.env.ADMIN_EMAIL).toLowerCase().trim();
    const adminPassword = process.env.ADMIN_PASSWORD;
    const adminName = process.env.ADMIN_NAME;

    let adminUser = await User.findOne({ email: adminEmail });
    if (!adminUser) {
      adminUser = await User.create({
        name: adminName,
        email: adminEmail,
        password: adminPassword,
        phone: '+91 80000 12345',
        role: 'superadmin',
        status: 'active',
        notes: 'Primary administrator seeded via seed script',
      });
      console.log(`[SeedFullCatalog] Initial superadmin created (${adminEmail})`);
    } else {
      console.log(`[SeedFullCatalog] Superadmin verified (${adminEmail})`);
    }

    // 3. Upsert Categories
    console.log('[SeedFullCatalog] Upserting Categories...');
    let catCount = 0;
    const allCategories = [
      ...adminData.INITIAL_CATEGORIES,
      ...userSeedData.INITIAL_CATEGORIES,
    ];

    for (const c of allCategories) {
      const slug = c.slug || c.id;
      const img = c.image || c.imageUrl || '';
      await Category.findOneAndUpdate(
        { $or: [{ slug }, { id: c.id }] },
        {
          $set: {
            id: c.id || slug,
            name: c.name,
            slug,
            description: c.description || '',
            image: img,
            imageUrl: img,
            status: c.status || 'active',
            featured: Boolean(c.featured ?? c.isFeatured),
            isFeatured: Boolean(c.isFeatured ?? c.featured),
            order: c.order || 0,
            itemCount: c.itemCount || 0,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      catCount++;
    }
    console.log(`[SeedFullCatalog] Categories synchronized: ${catCount}`);

    // 4. Upsert Subcategories
    console.log('[SeedFullCatalog] Upserting Subcategories...');
    let subCount = 0;
    for (const sc of adminData.INITIAL_SUBCATEGORIES) {
      await Subcategory.findOneAndUpdate(
        { categoryId: sc.categoryId, slug: sc.slug },
        {
          $set: {
            id: sc.id,
            categoryId: sc.categoryId,
            name: sc.name,
            slug: sc.slug,
            description: sc.description || '',
            image: sc.image || '',
            status: sc.status || 'active',
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      subCount++;
    }
    console.log(`[SeedFullCatalog] Subcategories synchronized: ${subCount}`);

    // 5. Upsert Products
    console.log('[SeedFullCatalog] Upserting Products & Multi-Variant Catalog...');
    let prodCount = 0;

    // Helper to synthesize or normalize variants
    const colorCodes = {
      'Black': '#1A1A1A',
      'Black Obsidian': '#1A1A1A',
      'Charcoal Black': '#222222',
      'Dark Chocolate': '#3D2314',
      'Cognac Tan': '#9C6644',
      'Espresso Brown': '#4B2810',
      'Caramel Tan': '#9C6644',
      'Navy Blue': '#1E293B',
      'Ivory Cream': '#F4EFEA',
      'Graphite Grey': '#4A5568',
      'Olive Green': '#3E4E3A',
      'Vintage Tan': '#A77B5A',
      'Mocha Espresso': '#2B170B',
      'Warm Beige': '#DDB892',
      'Midnight Noir': '#1A1817',
    };

    const normalizeVariants = (p) => {
      if (Array.isArray(p.variants) && p.variants.length > 0) {
        return p.variants.map((v, idx) => {
          const orig = Number(v.originalPrice ?? v.comparePrice ?? v.price ?? p.mrp ?? p.price ?? p.basePrice ?? 0);
          const disc = Number(v.discountedPrice ?? v.price ?? p.price ?? p.basePrice ?? 0);
          const pct = orig > disc && orig > 0 ? Math.round(((orig - disc) / orig) * 100) : 0;
          const imgs = Array.isArray(v.images) && v.images.length > 0
            ? v.images
            : (v.image ? [v.image] : (p.imageUrls || p.images || []));

          return {
            id: v.id || `var-${p.id}-${idx + 1}`,
            productId: p.id,
            name: v.name || `${v.colorName || 'Default'} Edition`,
            colorName: v.colorName || 'Default',
            colorCode: v.colorCode || colorCodes[v.colorName] || '#3D2314',
            styleName: v.styleName || 'Standard',
            sku: v.sku || `${p.sku || p.baseSku || 'KB-PRD'}-${idx + 1}`,
            price: disc,
            discountedPrice: disc,
            comparePrice: orig,
            originalPrice: orig,
            discountPercentage: pct,
            stock: typeof v.stock === 'number' ? v.stock : (p.stockQuantity || 12),
            status: v.status || 'active',
            image: imgs[0] || v.image || '',
            images: imgs,
          };
        });
      }

      // Synthesize variants from availableColors
      const colors = Array.isArray(p.availableColors) && p.availableColors.length > 0
        ? p.availableColors
        : ['Default'];

      const origPrice = Number(p.mrp ?? p.comparePrice ?? p.basePrice ?? p.price ?? 0);
      const discPrice = Number(p.price ?? p.basePrice ?? 0);
      const discPct = origPrice > discPrice && origPrice > 0 ? Math.round(((origPrice - discPrice) / origPrice) * 100) : 0;
      const imgs = (p.imageUrls && p.imageUrls.length > 0) ? p.imageUrls : (p.images || []);

      return colors.map((col, idx) => ({
        id: `var-${p.id}-${idx + 1}`,
        productId: p.id,
        name: `${col} Edition`,
        colorName: col,
        colorCode: colorCodes[col] || '#3D2314',
        styleName: 'Standard',
        sku: `${p.sku || p.baseSku || 'KB-PRD'}-${idx + 1}`,
        price: discPrice,
        discountedPrice: discPrice,
        comparePrice: origPrice,
        originalPrice: origPrice,
        discountPercentage: discPct,
        stock: typeof p.stockQuantity === 'number' ? Math.max(2, Math.floor(p.stockQuantity / colors.length)) : 10,
        status: 'active',
        image: imgs[0] || '',
        images: imgs,
      }));
    };

    const combinedProducts = [
      ...adminData.INITIAL_PRODUCTS,
      ...userSeedData.INITIAL_PRODUCTS,
    ];

    for (const raw of combinedProducts) {
      const variants = normalizeVariants(raw);
      const basePrice = Number(raw.basePrice ?? raw.price ?? 0);
      const comparePrice = Number(raw.comparePrice ?? raw.mrp ?? 0);
      const imgs = Array.isArray(raw.images) && raw.images.length > 0
        ? raw.images
        : (Array.isArray(raw.imageUrls) ? raw.imageUrls : []);

      const totalStock = variants.reduce((sum, v) => sum + (v.stock || 0), 0);

      await Product.findOneAndUpdate(
        { $or: [{ slug: raw.slug }, { id: raw.id }] },
        {
          $set: {
            id: raw.id,
            name: raw.name,
            slug: raw.slug,
            description: raw.description || '',
            categoryId: raw.categoryId,
            subcategoryId: raw.subcategoryId || '',
            brand: raw.brand || 'KILLEON BAGS',
            material: raw.material || '',
            basePrice,
            price: basePrice,
            comparePrice,
            mrp: comparePrice,
            baseSku: raw.baseSku || raw.sku || `KB-${raw.id}`,
            sku: raw.sku || raw.baseSku || `KB-${raw.id}`,
            status: raw.status || (raw.active !== false ? 'active' : 'inactive'),
            active: raw.status === 'active' || raw.active !== false,
            isFeatured: Boolean(raw.isFeatured ?? raw.featured),
            isBestseller: Boolean(raw.isBestseller ?? raw.bestseller),
            isNew: Boolean(raw.isNew ?? raw.newArrival),
            featured: Boolean(raw.featured ?? raw.isFeatured),
            bestseller: Boolean(raw.bestseller ?? raw.isBestseller),
            newArrival: Boolean(raw.newArrival ?? raw.isNew),
            stockQuantity: totalStock,
            rating: raw.rating || 4.8,
            reviewCount: raw.reviewCount || 12,
            dimensions: raw.dimensions || '',
            weight: raw.weight || '',
            warranty: raw.warranty || '1-Year Limited Bag Warranty',
            features: raw.features || [],
            availableColors: raw.availableColors || variants.map((v) => v.colorName),
            images: imgs,
            imageUrls: imgs,
            seoTitle: raw.seoTitle || `${raw.name} | KILLEON BAGS Luxury`,
            seoDescription: raw.seoDescription || (raw.description ? raw.description.slice(0, 160) : ''),
            variants,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      prodCount++;
    }
    console.log(`[SeedFullCatalog] Products synchronized: ${prodCount}`);

    // 6. Upsert Coupons
    console.log('[SeedFullCatalog] Upserting Coupons...');
    let couponCount = 0;
    const demoCoupons = [
      {
        code: 'KILLEON10',
        type: 'percentage',
        discountValue: 10,
        minOrderValue: 0,
        maxDiscountAmount: 1000,
        startDate: '2026-01-01',
        expiryDate: '2027-12-31',
        active: true,
        description: '10% off on all bags (up to ₹1,000 off)',
        eligibleCategoryIds: [],
      },
      {
        code: 'EXECUTIVE25',
        type: 'percentage',
        discountValue: 25,
        minOrderValue: 3000,
        maxDiscountAmount: 2500,
        startDate: '2026-01-01',
        expiryDate: '2027-12-31',
        active: true,
        description: 'Flat 25% off on Office Bags, Laptop Bags & Business Briefcases above ₹3,000',
        eligibleCategoryIds: ['cat-office-bags', 'cat-laptop-bags', 'cat-business-briefcases'],
      },
      {
        code: 'NEXT20',
        type: 'percentage',
        discountValue: 20,
        minOrderValue: 1999,
        maxDiscountAmount: 1500,
        startDate: '2026-01-01',
        expiryDate: '2027-12-31',
        active: true,
        description: '20% off on orders above ₹1,999 (up to ₹1,500 off)',
        eligibleCategoryIds: [],
      },
      {
        code: 'VOYAGE25',
        type: 'percentage',
        discountValue: 25,
        minOrderValue: 4999,
        maxDiscountAmount: 2000,
        startDate: '2026-01-01',
        expiryDate: '2027-12-31',
        active: true,
        description: '25% off on luxury executive orders above ₹4,999',
        eligibleCategoryIds: [],
      },
      {
        code: 'FESTIVE500',
        type: 'fixed',
        discountValue: 500,
        minOrderValue: 2999,
        startDate: '2026-01-01',
        expiryDate: '2027-12-31',
        active: true,
        description: 'Flat ₹500 off on festive orders above ₹2,999',
        eligibleCategoryIds: [],
      },
      {
        code: 'FREESHIP',
        type: 'free_shipping',
        discountValue: 0,
        minOrderValue: 0,
        startDate: '2026-01-01',
        expiryDate: '2027-12-31',
        active: true,
        description: 'Complimentary Pan-India express delivery',
        eligibleCategoryIds: [],
      },
    ];

    for (const cp of demoCoupons) {
      await Coupon.findOneAndUpdate(
        { code: cp.code.toUpperCase() },
        {
          $set: {
            code: cp.code.toUpperCase(),
            description: cp.description || '',
            type: cp.type || 'percentage',
            discountValue: cp.discountValue,
            value: cp.discountValue,
            minOrderValue: cp.minOrderValue || 0,
            minOrder: cp.minOrderValue || 0,
            maxDiscountAmount: cp.maxDiscountAmount || null,
            startDate: new Date(cp.startDate || '2026-01-01'),
            expiryDate: new Date(cp.expiryDate || '2027-12-31'),
            active: cp.active !== false,
            status: cp.active !== false ? 'active' : 'inactive',
            usageLimit: cp.usageLimit || 1000,
            eligibleCategoryIds: cp.eligibleCategoryIds || [],
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      couponCount++;
    }
    console.log(`[SeedFullCatalog] Coupons synchronized: ${couponCount}`);

    // 9. Upsert Offers & QR Passes
    console.log('[SeedFullCatalog] Upserting Offers & QR Passes...');
    let offerCount = 0;
    const allOffers = [
      ...adminData.INITIAL_OFFERS,
      ...adminData.INITIAL_QR_CARDS.map((qr) => ({ ...qr, isQrCard: true })),
    ];

    for (const off of allOffers) {
      const code = (off.code || off.couponCode || '').toUpperCase();
      await Offer.findOneAndUpdate(
        { id: off.id },
        {
          $set: {
            id: off.id,
            offerId: off.offerId || null,
            title: off.title,
            description: off.description || '',
            badge: off.badge || '',
            code,
            couponCode: code,
            type: off.type || 'percent',
            value: off.value || 0,
            discountText: off.discountText || `${off.value}% OFF`,
            minOrder: off.minOrder || 0,
            minOrderValue: off.minOrder || 0,
            maxDiscount: off.maxDiscount || null,
            startDate: new Date(off.startDate || off.validFrom || '2026-01-01'),
            expiryDate: new Date(off.expiryDate || off.validUntil || '2027-12-31'),
            usageLimit: off.usageLimit || off.claimLimit || 500,
            claimLimit: off.claimLimit || off.usageLimit || 200,
            claimsCount: off.claimsCount || 0,
            scanCount: off.scanCount || 0,
            usageCount: off.usageCount || 0,
            qrTargetUrl: off.qrTargetUrl || '',
            eligibleCategories: off.eligibleCategories || [],
            terms: off.terms || [],
            isQrCard: Boolean(off.isQrCard),
            status: off.status || 'active',
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      offerCount++;
    }
    console.log(`[SeedFullCatalog] Offers & QR Cards synchronized: ${offerCount}`);

    // 10. Upsert Stores
    console.log('[SeedFullCatalog] Upserting Stores...');
    let storeCount = 0;
    const allStores = [
      ...adminData.INITIAL_STORES,
      ...storesData.STORE_LOCATIONS,
    ];

    for (const st of allStores) {
      const img = st.mainImage || st.imageUrl || '';
      await Store.findOneAndUpdate(
        { $or: [{ id: st.id }, { name: st.name }] },
        {
          $set: {
            id: st.id,
            name: st.name,
            address: st.address,
            city: st.city,
            state: st.state,
            pincode: st.pincode || '',
            phone: st.phone || '',
            email: st.email || '',
            openingHours: st.openingHours || 'Mon – Sun: 10:30 AM – 9:00 PM',
            mainImage: img,
            imageUrl: img,
            galleryImages: st.galleryImages || [],
            status: st.status || 'active',
            mapUrl: st.mapUrl || '',
            mapQuery: st.mapQuery || '',
            coordinates: st.coordinates || { lat: null, lng: null },
            isDemo: Boolean(st.isDemo),
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      storeCount++;
    }
    console.log(`[SeedFullCatalog] Stores synchronized: ${storeCount}`);

    // 11. Upsert CMS Website Content
    console.log('[SeedFullCatalog] Upserting CMS Website Content & Settings...');
    const cmsMap = [
      { key: 'homepage', title: 'Homepage Content', data: adminData.INITIAL_HOMEPAGE_CONTENT },
      { key: 'about', title: 'About Atelier Content', data: adminData.INITIAL_ABOUT_CONTENT },
      { key: 'contact', title: 'Contact Us Content', data: adminData.INITIAL_CONTACT_CONTENT },
      { key: 'privacy', title: 'Privacy Policy', data: adminData.INITIAL_PRIVACY_CONTENT },
      { key: 'terms', title: 'Terms & Conditions', data: adminData.INITIAL_TERMS_CONTENT },
      { key: 'shipping', title: 'Shipping Policy', data: adminData.INITIAL_SHIPPING_CONTENT },
      { key: 'return', title: 'Return Policy', data: adminData.INITIAL_RETURN_CONTENT },
      { key: 'faqs', title: 'Frequently Asked Questions', data: adminData.INITIAL_FAQS },
      { key: 'footer', title: 'Footer Layout Content', data: adminData.INITIAL_FOOTER_CONTENT },
      { key: 'settings', title: 'Store Global Settings', data: adminData.INITIAL_SETTINGS },
    ];

    for (const item of cmsMap) {
      await Content.findOneAndUpdate(
        { key: item.key },
        {
          $set: {
            key: item.key,
            title: item.title,
            status: 'published',
            lastUpdated: new Date(),
            data: item.data,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
    console.log(`[SeedFullCatalog] CMS Content sections synchronized: ${cmsMap.length}`);

    console.log('\n======================================================');
    console.log('  COMPLETE KILLEON CATALOG SEEDING FINISHED SUCCESSFULLY');
    console.log('======================================================\n');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('[SeedFullCatalog] Error during execution:', error);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
}

seedFullCatalog();
