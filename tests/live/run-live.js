#!/usr/bin/env node
// LeadForge — Live Lead Generation Test Run (Windows + cross-platform)
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const REPORT = path.join(__dirname, "../../QA-LIVE-REPORT.md");
const cwd = path.join(__dirname, "../..");

function run(name, cmd, opts = {}) {
  process.stdout.write(`\n▶ ${name}... `);
  try {
    execSync(cmd, {
      cwd,
      stdio: opts.silent ? "pipe" : "inherit",
      timeout: opts.timeout || 60000,
      shell: true,
    });
    console.log("✅");
    return true;
  } catch (e) {
    console.log("❌");
    return false;
  }
}

async function main() {
  console.log("\n╔══════════════════════════════════════════════════╗");
  console.log("║  LeadForge — Live Lead Generation Test Run       ║");
  console.log("╚══════════════════════════════════════════════════╝\n");

  let report = "# LeadForge Live QA Report\n\n";
  report += `Date: ${new Date().toISOString()}\n\n`;

  if (!run("Redis check", "node tests/setup/redis.check.js", { silent: true })) {
    report += "- ❌ Redis: not running or not installed\n";
    report += "\n**Next steps:** Install Redis (WSL2, or https://github.com/microsoftarchive/redis/releases) or set REDIS_URL in .env to Upstash.\n";
    fs.writeFileSync(REPORT, report, "utf8");
    console.log("\nReport saved to:", REPORT);
    process.exit(1);
  }
  report += "- ✅ Redis: connected\n";

  if (!run("Stack check", "node tests/setup/stack.check.js", { silent: true })) {
    report += "- ❌ Stack: backend/frontend/DB not ready\n";
    report += "\n**Next steps:** Start backend (cd backend && node server.js), frontend (cd frontend && npm run dev), ensure PostgreSQL is running.\n";
    fs.writeFileSync(REPORT, report, "utf8");
    process.exit(1);
  }
  report += "- ✅ Stack: all services up\n";

  const screenshotsDir = path.join(__dirname, "screenshots");
  if (!fs.existsSync(screenshotsDir)) fs.mkdirSync(screenshotsDir, { recursive: true });

  let hotOk = run(
    "Hot Lead campaign",
    "npx playwright test tests/live/hot-leads.spec.js --reporter=list --timeout=700000",
    { timeout: 720000 }
  );
  report += hotOk ? "- ✅ Hot Leads: PASSED\n" : "- ❌ Hot Leads: FAILED\n";

  let coldOk = run(
    "Cold Lead campaign",
    "npx playwright test tests/live/cold-leads.spec.js --reporter=list --timeout=700000",
    { timeout: 720000 }
  );
  report += coldOk ? "- ✅ Cold Leads: PASSED\n" : "- ❌ Cold Leads: FAILED\n";

  report += "\n---\n\n";
  if (hotOk && coldOk) {
    report += "**✅ FINAL STATUS: ALL PASSED — REAL LEADS GENERATED**\n";
    console.log("\n╔══════════════════════════════════════════════════╗");
    console.log("║  ✅ ALL TESTS PASSED — REAL LEADS GENERATED     ║");
    console.log("╚══════════════════════════════════════════════════╝");
  } else {
    report += "**❌ FINAL STATUS: FAILURES — CHECK LOGS**\n";
    console.log("\n╔══════════════════════════════════════════════════╗");
    console.log("║  ❌ SOME TESTS FAILED — CHECK OUTPUT ABOVE        ║");
    console.log("╚══════════════════════════════════════════════════╝");
  }

  report += `\nScreenshots: tests/live/screenshots/\n`;
  fs.writeFileSync(REPORT, report, "utf8");
  console.log("\nReport saved to:", REPORT);
  process.exit(hotOk && coldOk ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
