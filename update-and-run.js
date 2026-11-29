"use strict";

const { spawnSync } = require("child_process");
const path = require("path");

const REPO_DIR = __dirname;
const GENERATOR = path.join(REPO_DIR, "generate.js");

function run(command, args, cwd) {
    const result = spawnSync(command, args, {
        cwd,
        stdio: "inherit"
    });

    if (result.error) {
        console.error(`ERROR: ${result.error.message}`);
        process.exit(1);
    }

    if (result.status !== 0) {
        console.error(`ERROR: ${command} failed.`);
        process.exit(result.status || 1);
    }
}

console.log("\n================================");
console.log("   FFR Kiosk Update & Run");
console.log("================================\n");

console.log("Checking GitHub for updates...\n");

run("git", ["pull", "--ff-only"], REPO_DIR);

console.log("\nGitHub update complete.");

console.log("\nStarting kiosk generator...\n");

run(process.execPath, [GENERATOR], REPO_DIR);

console.log("\nKiosk generation complete.\n");
