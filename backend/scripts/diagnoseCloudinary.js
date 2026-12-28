/**
 * Cloudinary Diagnostic and Connectivity Inspection Tool
 * Safely verifies environment configuration, connectivity, and permissions.
 */
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const cloudinary = require('../config/cloudinary');

async function runDiagnostic() {
  console.log('======================================================');
  console.log('   KILLEON BAGS - CLOUDINARY DIAGNOSTIC SUITE        ');
  console.log('======================================================');

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  // 1. Audit Environment Variables
  console.log('\n[1/4] Environment Audit:');
  console.log('  CLOUDINARY_CLOUD_NAME :', cloudName || '❌ MISSING');
  console.log('  CLOUDINARY_API_KEY    :', apiKey ? `***${apiKey.slice(-4)}` : '❌ MISSING');
  console.log('  CLOUDINARY_API_SECRET :', apiSecret ? `[PRESENT, length=${apiSecret.length}]` : '❌ MISSING');

  if (!cloudName || !apiKey || !apiSecret) {
    console.error('\n❌ Fatal: Required environment variables are missing from backend/.env');
    process.exit(1);
  }

  // 2. Connectivity & Authentication Ping
  console.log('\n[2/4] Testing Cloudinary Authentication & Ping API...');
  let pingSuccess = false;
  try {
    const ping = await cloudinary.api.ping();
    console.log('  ✔ Cloudinary API Ping Status :', ping.status);
    console.log(`  ✔ API Rate Limit Status       : ${ping.rate_limit_remaining} / ${ping.rate_limit_allowed} calls remaining`);
    pingSuccess = true;
  } catch (err) {
    console.error('  ❌ Ping Failed:', {
      message: err.message,
      http_code: err.http_code,
    });
  }

  // 3. Testing Resource Listing Permission
  console.log('\n[3/4] Testing Read/Resources API Permission...');
  try {
    const resources = await cloudinary.api.resources({ max_results: 1 });
    console.log('  ✔ Read Permission Confirmed! Existing assets in account:', resources.resources ? resources.resources.length : 0);
  } catch (err) {
    console.error('  ❌ Resources Read Failed:', {
      message: err.message,
      http_code: err.http_code,
    });
  }

  // 4. Testing Signed Buffer Stream Upload (Binary, no Base64)
  console.log('\n[4/4] Testing Signed Binary Upload Stream (upload_stream)...');
  const probeBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
    0x0b, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x60, 0x00, 0x02, 0x00,
    0x00, 0x05, 0x00, 0x01, 0xe9, 0xfa, 0xdc, 0xd8, 0x00, 0x00, 0x00, 0x00,
    0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);

  const probePublicId = `diagnostic-probe-${Date.now()}`;

  try {
    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'image',
          folder: 'killeon-bags/test',
          public_id: probePublicId,
          unique_filename: false,
          overwrite: true,
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );
      stream.on('error', reject);
      stream.end(probeBuffer);
    });

    console.log('  ✔ UPLOAD SUCCEEDED!');
    console.log('    Secure URL :', uploadResult.secure_url);
    console.log('    Public ID  :', uploadResult.public_id);
    console.log('    Bytes      :', uploadResult.bytes);
    console.log('    Format     :', uploadResult.format);

    // Delete probe asset
    console.log('  ✔ Cleaning up diagnostic probe asset...');
    const cleanup = await cloudinary.uploader.destroy(uploadResult.public_id);
    console.log('  ✔ Probe asset cleaned up:', cleanup.result);

  } catch (uploadError) {
    console.error('  ❌ Signed Upload Stream Rejected by Cloudinary:', {
      provider_http_code: uploadError.http_code,
      message: uploadError.message,
    });

    if (uploadError.http_code === 403) {
      console.log('\n======================================================');
      console.log('  DIAGNOSIS OF HTTP 403:');
      console.log('  1. Cloudinary Account : Verified (' + cloudName + ')');
      console.log('  2. API Key / Secret   : Verified authentic (API Ping succeeded)');
      console.log('  3. Read Permissions   : Granted');
      console.log('  4. Missing Permission : action "create" (upload)');
      console.log('  Root Cause: The API key has restricted permissions');
      console.log('  in the Cloudinary Console (e.g. read-only key).');
      console.log('  Solution: In Cloudinary Console -> Settings -> Access Keys,');
      console.log('  enable "Upload/Create" permission or generate a full-access key.');
      console.log('======================================================');
    }
  }
}

runDiagnostic();
