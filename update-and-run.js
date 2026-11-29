"use strict";

const https = require("https");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const REPO_DIR = __dirname;
const GENERATOR = path.join(REPO_DIR, "generate.js");

const GENERATOR_URL =
    "https://raw.githubusercontent.com/neverson42/ffrkiosk/refs/heads/main/generate.js";

function download(url, destination) {
    return new Promise((resolve, reject) => {
        https.get(url, response => {
            if (response.statusCode !== 200) {
                response.resume();
                reject(new Error(`GitHub returned HTTP ${response.statusCode}`));
                return;
            }

            const tempFile = destination + ".tmp";
            const file = fs.createWriteStream(tempFile);

            response.pipe(file);

            file.on("finish", () => {
                file.close(() => {
                    fs.renameSync(tempFile, destination);
                    resolve();
                });
            });

            file.on("error", error => {
                fs.unlinkSync(tempFile);
                reject(error);
            });
        }).on("error", reject);
    });
}

async function main() {
    console.log("\n================================");
    console.log("   FFR Kiosk Update & Run");
    console.log("================================\n");

    console.log("Downloading latest generate.js from GitHub...\n");

    await download(GENERATOR_URL, GENERATOR);

    console.log("Download complete.");
    console.log("Starting kiosk generator...\n");

    const result = spawnSync(process.execPath, [GENERATOR], {
        cwd: REPO_DIR,
        stdio: "inherit"
    });

    if (result.error) throw result.error;
    if (result.status !== 0) {
        process.exit(result.status || 1);
    }

    console.log("\nKiosk generation complete.\n");
}

main().catch(error => {
    console.error(`\nUPDATE FAILED: ${error.message}`);
    process.exit(1);
});
