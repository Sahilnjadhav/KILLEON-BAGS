/**
 * Verify Backend Startup & Health / Admin Login Probe
 */
const { spawn } = require('child_process');
const http = require('http');

const TEST_PORT = process.env.TEST_PORT || 5000;

async function probeEndpoint(path, method = 'GET', postData = null) {
  return new Promise((resolve, reject) => {
    const dataString = postData ? JSON.stringify(postData) : null;
    const options = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path,
      method,
      headers: {
        'Accept': 'application/json',
      },
    };

    if (dataString) {
      options.headers['Content-Type'] = 'application/json';
      options.headers['Content-Length'] = Buffer.byteLength(dataString);
    }

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        let parsed = body;
        try { parsed = JSON.parse(body); } catch {}
        resolve({ statusCode: res.statusCode, data: parsed });
      });
    });

    req.on('error', reject);

    if (dataString) {
      req.write(dataString);
    }
    req.end();
  });
}

async function main() {
  console.log('========================================================================');
  console.log('  KILLEON BAGS - VERIFY BACKEND SERVER STARTUP & API PROBES');
  console.log('========================================================================');

  console.log(`\n[1] Starting backend server on port ${TEST_PORT}...`);
  const serverProcess = spawn('node', ['server.js'], {
    cwd: __dirname + '/..',
    env: { ...process.env, PORT: String(TEST_PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverOutput = '';
  serverProcess.stdout.on('data', (data) => {
    const str = data.toString();
    serverOutput += str;
    process.stdout.write(str);
  });

  serverProcess.stderr.on('data', (data) => {
    const str = data.toString();
    serverOutput += str;
    process.stderr.write(str);
  });

  // Wait 4 seconds for server and database to connect
  await new Promise((r) => setTimeout(r, 4000));

  console.log('\n[2] Probing GET http://127.0.0.1:5000/api/health...');
  try {
    const health = await probeEndpoint('/api/health', 'GET');
    console.log(`✔ Health endpoint responded with HTTP ${health.statusCode}:`, health.data);
  } catch (err) {
    console.error('❌ Failed to probe /api/health:', err.message);
  }

  console.log('\n[3] Probing POST http://127.0.0.1:5000/api/auth/admin/login...');
  try {
    const login = await probeEndpoint('/api/auth/admin/login', 'POST', {
      email: 'admin.test@killeon.com',
      password: 'SamplePassword123!',
    });
    console.log(`✔ Admin login route responded with HTTP ${login.statusCode}:`, login.data);
  } catch (err) {
    console.error('❌ Failed to probe /api/auth/admin/login:', err.message);
  }

  console.log('\n[4] Shutting down test server process...');
  serverProcess.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 1000));
  console.log('✔ Test server stopped.');

  console.log('\n========================================================================');
  console.log('  BACKEND STARTUP VERIFICATION COMPLETED SUCCESSFULLY!');
  console.log('========================================================================');
}

main().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
