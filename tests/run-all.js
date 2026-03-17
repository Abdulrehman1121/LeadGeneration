#!/usr/bin/env node
// LeadForge QA — Full test run (unit + integration). E2E optional.
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const REPORT = path.join(__dirname, "../QA-FINAL-REPORT.md");
let pass = 0;
let fail = 0;
const results = [];

function run(name, cmd) {
  process.stdout.write(`\n▶ ${name} ... `);
  try {
    execSync(cmd, {
      cwd: path.join(__dirname, ".."),
      stdio: "pipe",
      timeout: 120000,
    });
    pass++;
    results.push({ name, ok: true });
    console.log("✅ PASSED");
    return true;
  } catch (e) {
    fail++;
    results.push({ name, ok: false, msg: e.message || "" });
    console.log("❌ FAILED");
    return false;
  }
}

console.log("\n═══════════════════════════════════════════════");
console.log(" LeadForge QA — Autonomous Test Run");
console.log("═══════════════════════════════════════════════");

run("Env check", "node tests/setup/env.check.js");
run("Service Intelligence", "npx jest tests/unit/serviceIntelligence.test.js --forceExit --silent");
run("Email Verifier", "npx jest tests/unit/emailVerifier.test.js --forceExit --silent");
run("Phone Verifier", "npx jest tests/unit/phoneVerifier.test.js --forceExit --silent");
run("Lead Quality Filter", "npx jest tests/unit/leadQualityFilter.test.js --forceExit --silent");
run("Database Integrity", "npx jest tests/integration/database.test.js --forceExit --silent");
run("API Integration", "npx jest tests/integration/api.test.js --forceExit --silent");

let report = `# LeadForge v3.0 — Script QA Final Report
Date       : ${new Date().toISOString().split("T")[0]}
Run By     : Autonomous QA Script Agent
Test Runner: Jest

## Suite Results
`;
results.forEach((r) => {
  report += `${r.ok ? "✅" : "❌"} ${r.name}\n`;
});
report += `
## Summary
- Passed: ${pass}
- Failed: ${fail}

`;
if (fail === 0) {
  report += "**STATUS: ✅ ALL PASSED — READY FOR USERS**\n";
} else {
  report += `**STATUS: ❌ ${fail} FAILED — NEEDS FIXES**\n`;
}

fs.writeFileSync(REPORT, report, "utf8");
console.log("\n═══════════════════════════════════════════════");
console.log(` RESULTS: ${pass} passed / ${fail} failed`);
console.log("═══════════════════════════════════════════════");
console.log(`Report written to ${REPORT}\n`);
process.exit(fail > 0 ? 1 : 0);
