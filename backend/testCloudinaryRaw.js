
require("dotenv").config();

const cloudinary = require("./config/cloudinary");

async function testRawUpload() {
  try {
    const config = cloudinary.config();

    console.log("\n========== CLOUDINARY RAW TEST ==========");

    // Display credential information safely
    console.log("Cloud name:", config.cloud_name);
    console.log(
      "API key:",
      config.api_key
        ? `********${config.api_key.slice(-4)}`
        : "MISSING"
    );
    console.log(
      "API secret present:",
      Boolean(config.api_secret)
    );

    if (!config.cloud_name || !config.api_key || !config.api_secret) {
      throw new Error("Cloudinary credentials are missing.");
    }

    const timestamp = Math.floor(Date.now() / 1000);

    // These parameters must be signed
    const paramsToSign = {
      folder: "killeon-bags/test",
      timestamp,
    };

    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      config.api_secret
    );

    // Small PNG test image
    const imageBuffer = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6ioAAAAASUVORK5CYII=",
      "base64"
    );

    const form = new FormData();

    form.append(
      "file",
      new Blob([imageBuffer], { type: "image/png" }),
      "test.png"
    );

    form.append("api_key", config.api_key);
    form.append("timestamp", String(timestamp));
    form.append("signature", signature);
    form.append("folder", paramsToSign.folder);

    const url =
      `https://api.cloudinary.com/v1_1/${config.cloud_name}/image/upload`;

    console.log("\nSending direct signed HTTP request...");

    const response = await fetch(url, {
      method: "POST",
      body: form,
    });

    const responseText = await response.text();

    console.log("\n========== CLOUDINARY RESPONSE ==========");
    console.log("HTTP STATUS:", response.status);
    console.log("STATUS TEXT:", response.statusText);

    console.log("\nIMPORTANT RESPONSE HEADERS:");
    console.log(
      "X-Cld-Error:",
      response.headers.get("x-cld-error")
    );
    console.log(
      "Content-Type:",
      response.headers.get("content-type")
    );
    console.log(
      "Request ID:",
      response.headers.get("x-request-id")
    );

    console.log("\nRESPONSE BODY:");
    console.log(responseText);

    console.log("=========================================");

  } catch (error) {
    console.error("\nRAW CLOUDINARY TEST ERROR:");
    console.error(error.message);
  }
}

testRawUpload();
