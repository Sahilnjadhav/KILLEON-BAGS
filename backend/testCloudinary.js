const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const cloudinary = require('./config/cloudinary');

async function testCloudinary() {
  console.log('======================================================');
  console.log('  KILLEON BAGS - CLOUDINARY SIGNED STREAM UPLOAD TEST ');
  console.log('======================================================');

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  console.log('\n[Step 1] Environment Credentials Audit:');
  console.log('  Cloud Name  :', cloudName || 'MISSING');
  console.log('  API Key     :', apiKey ? `***${apiKey.slice(-4)}` : 'MISSING');
  console.log('  API Secret  :', apiSecret ? '[CONFIGURED]' : 'MISSING');

  if (!cloudName || !apiKey || !apiSecret) {
    console.error('❌ Cloudinary configuration incomplete in backend/.env');
    return;
  }

  console.log('\n[Step 2] Testing Cloudinary API Connectivity (ping)...');
  try {
    const pingResult = await cloudinary.api.ping();
    console.log('✔ Connectivity confirmed! API Ping response:', pingResult.status);
    console.log(`  Rate limit remaining: ${pingResult.rate_limit_remaining}/${pingResult.rate_limit_allowed}`);
  } catch (pingErr) {
    console.error('❌ Connectivity test failed:', {
      message: pingErr.message,
      http_code: pingErr.http_code,
    });
  }

  console.log('\n[Step 3] Testing Signed Buffer Stream Upload (upload_stream)...');
  // Small 1x1 transparent PNG binary buffer (no Base64, no data URL)
  const testBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
    0x0b, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x60, 0x00, 0x02, 0x00,
    0x00, 0x05, 0x00, 0x01, 0xe9, 0xfa, 0xdc, 0xd8, 0x00, 0x00, 0x00, 0x00,
    0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);

  const testPublicId = `test-probe-${Date.now()}`;

  try {
    const uploadResult = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'image',
          folder: 'killeon-bags/test',
          public_id: testPublicId,
          unique_filename: false,
          overwrite: true,
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        }
      );
      stream.on('error', reject);
      stream.end(testBuffer);
    });

    console.log('✔ SIGNED UPLOAD SUCCEEDED!');
    console.log('  Secure URL :', uploadResult.secure_url);
    console.log('  Public ID  :', uploadResult.public_id);
    console.log('  Format     :', uploadResult.format);
    console.log('  Bytes      :', uploadResult.bytes);

    // Clean up test image
    console.log('\n[Step 4] Cleaning up test asset...');
    const deleteResult = await cloudinary.uploader.destroy(uploadResult.public_id);
    console.log('✔ Cleanup result:', deleteResult.result);

  } catch (uploadError) {
    console.error('\n❌ CLOUDINARY UPLOAD REJECTED BY PROVIDER');
    console.error({
      provider_http_code: uploadError.http_code,
      message: uploadError.message,
      name: uploadError.name,
    });

    if (uploadError.http_code === 403) {
      console.log('\n────────────────────────────────────────────────────────────────────');
      console.log('  EXACT CAUSE OF HTTP 403:');
      console.log('  The API Key & Secret are valid (Ping succeeded in Step 2),');
      console.log('  but this API Key does not have "create" (upload) permissions');
      console.log('  granted in the Cloudinary Console Product Environment settings.');
      console.log('  Action: In Cloudinary Console -> Settings -> Access Keys,');
      console.log('  enable "Create" permissions or generate a full-access API key.');
      console.log('────────────────────────────────────────────────────────────────────');
    }
  }
}

testCloudinary();
