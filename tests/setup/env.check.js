// LeadForge — Environment check before running test suites
const { execSync } = require("child_process");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../backend/.env") });

let fetch;
try {
  fetch = require("node-fetch");
} catch (e) {
  fetch = globalThis.fetch;
}
const fetchStatus = (url, opts) =>
  fetch(url, opts).then((res) => ({ status: res.status }));

async function checkEnvironment() {
  const results = [];

  // CHECK 1 — Node version
  try {
    const node = execSync("node --version").toString().trim();
    const major = parseInt(node.replace("v", "").split(".")[0], 10);
    results.push({
      check: "Node.js version",
      pass: major >= 16,
      value: node,
    });
  } catch (e) {
    results.push({ check: "Node.js version", pass: false, value: e.message });
  }

  // CHECK 2 — Backend API reachable
  try {
    const res = await fetchStatus("http://localhost:4000/api/health");
    results.push({
      check: "Backend API :4000",
      pass: res.status === 200,
      value: `HTTP ${res.status}`,
    });
  } catch (e) {
    results.push({
      check: "Backend API :4000",
      pass: false,
      value: e.message,
    });
  }

  // CHECK 3 — Frontend reachable (optional for API-only tests)
  try {
    const res = await fetchStatus("http://localhost:3000");
    results.push({
      check: "Frontend :3000",
      pass: res.status === 200,
      value: `HTTP ${res.status}`,
    });
  } catch (e) {
    results.push({
      check: "Frontend :3000",
      pass: false,
      value: e.message,
    });
  }

  // CHECK 4 — Database connection
  try {
    const { Client } = require("pg");
    const db = new Client({
      connectionString:
        process.env.DATABASE_URL ||
        "postgresql://postgres:postgres@localhost:5432/leadforge",
    });
    await db.connect();
    await db.query("SELECT 1");
    await db.end();
    results.push({ check: "Database", pass: true, value: "Connected" });
  } catch (e) {
    results.push({ check: "Database", pass: false, value: e.message });
  }

  // CHECK 5 — Required tables exist
  try {
    const { Client } = require("pg");
    const db = new Client({
      connectionString:
        process.env.DATABASE_URL ||
        "postgresql://postgres:postgres@localhost:5432/leadforge",
    });
    await db.connect();
    const tables = await db.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_name IN ('jobs','leads')
    `);
    await db.end();
    const found = tables.rows.map((r) => r.table_name);
    results.push({
      check: "Tables: jobs + leads",
      pass: found.includes("jobs") && found.includes("leads"),
      value: found.join(", ") || "none",
    });
  } catch (e) {
    results.push({ check: "DB Tables", pass: false, value: e.message });
  }

  // CHECK 6 — service_tags column exists
  try {
    const { Client } = require("pg");
    const db = new Client({
      connectionString:
        process.env.DATABASE_URL ||
        "postgresql://postgres:postgres@localhost:5432/leadforge",
    });
    await db.connect();
    const col = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name='leads' AND column_name='service_tags'
    `);
    await db.end();
    results.push({
      check: "Column: leads.service_tags",
      pass: col.rows.length > 0,
      value: col.rows.length > 0 ? "EXISTS" : "MISSING",
    });
  } catch (e) {
    results.push({
      check: "service_tags column",
      pass: false,
      value: e.message,
    });
  }

  // PRINT RESULTS
  console.log("\n═══════════════ ENVIRONMENT CHECK ═══════════════");
  results.forEach((r) => {
    console.log(`${r.pass ? "✅" : "❌"} ${r.check}: ${r.value}`);
  });
  const failed = results.filter((r) => !r.pass);
  if (failed.length > 0) {
    console.log(`\n⚠️  ${failed.length} checks failed. Fix before running tests.`);
    process.exit(1);
  } else {
    console.log("\n✅ All environment checks passed.");
    process.exit(0);
  }
}

checkEnvironment().catch((err) => {
  console.error(err);
  process.exit(1);
});
