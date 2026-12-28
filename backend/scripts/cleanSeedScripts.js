const fs = require('fs');
const path = require('path');

// 1. Clean seedData.js
const seedDataPath = path.join(__dirname, 'seedData.js');
let seedData = fs.readFileSync(seedDataPath, 'utf8');

const sStart = seedData.indexOf('    // 3. Seed Products');
const sEnd = seedData.indexOf('    // 4. Seed Coupons');
if (sStart !== -1 && sEnd !== -1) {
  const replacement = '    // 3. Seed Products - Disabled: all products are managed dynamically via Admin Panel\n    console.log("[SeedData] Products are managed dynamically via Admin Panel.");\n    const productsData = [];\n\n';
  seedData = seedData.slice(0, sStart) + replacement + seedData.slice(sEnd);
  fs.writeFileSync(seedDataPath, seedData, 'utf8');
  console.log('Cleaned productsData from seedData.js');
}

// 2. Clean seedFullCatalog.js
const fullCatalogPath = path.join(__dirname, 'seedFullCatalog.js');
if (fs.existsSync(fullCatalogPath)) {
  let fullCatalog = fs.readFileSync(fullCatalogPath, 'utf8');
  // Check if it seeds products
  if (fullCatalog.includes('Product.deleteMany') || fullCatalog.includes('Product.create') || fullCatalog.includes('Product.insertMany')) {
    fullCatalog = fullCatalog.replace(/await Product\.deleteMany\([^)]*\);?/g, '// Product.deleteMany disabled to preserve dynamic products');
    fullCatalog = fullCatalog.replace(/await Product\.insertMany\([^)]*\);?/g, '// Product.insertMany disabled');
    fullCatalog = fullCatalog.replace(/await Product\.create\([^)]*\);?/g, '// Product.create disabled');
    fs.writeFileSync(fullCatalogPath, fullCatalog, 'utf8');
    console.log('Cleaned product seeding in seedFullCatalog.js');
  }
}

console.log('Seed scripts cleaned.');
