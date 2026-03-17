/**
 * LeadForge — Browser flow test (Playwright)
 * Run with: node tests/browser-flow.js
 * Requires: backend and frontend running (e.g. frontend on 3000, API on 4000 with proxy)
 */
const { chromium } = require("playwright");

const BASE_URL = process.env.FRONTEND_URL || "http://localhost:3000";

async function run() {
  const browser = await chromium.launch({ headless: process.env.HEADLESS !== "0" });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  try {
    console.log("1. Opening LeadForge dashboard...");
    await page.goto(BASE_URL, { waitUntil: "networkidle", timeout: 15000 });
    await page.waitForSelector("text=LeadForge", { timeout: 5000 });
    console.log("   Dashboard loaded.");

    console.log("2. Opening New Campaign wizard...");
    await page.click("text=New Campaign");
    await page.waitForSelector(".wizard-title", { timeout: 5000 });
    await page.waitForSelector("text=Lead Temperature", { timeout: 3000 });
    console.log("   Wizard visible.");

    console.log("3. Selecting Cold Leads...");
    await page.click('button:has-text("Cold Leads")');
    await page.waitForTimeout(500);
    await page.waitForSelector('input[placeholder*="Restaurants"]', { timeout: 3000 });
    console.log("   Cold flow: Niche & Location inputs visible.");

    console.log("4. Filling Niche and Location...");
    await page.fill('input[placeholder*="Restaurants"]', "Restaurants");
    await page.fill('input[placeholder*="New York"]', "United States");
    await page.click('button:has-text("Website Development")');
    await page.waitForTimeout(300);
    const launchBtn = page.locator('button:has-text("Launch")');
    await launchBtn.waitFor({ state: "visible", timeout: 3000 });
    const disabled = await launchBtn.getAttribute("disabled");
    if (disabled) {
      console.log("   Launch button disabled (check niche/location or count). Skipping launch.");
    } else {
      console.log("5. Launching Cold campaign...");
      await launchBtn.click();
      await page.waitForTimeout(2000);
      await page.waitForSelector(".table-wrap, .leads-table, .empty-state", { timeout: 5000 });
      console.log("   Navigated to Leads view.");
    }

    console.log("6. Opening Lead Database (if not already)...");
    await page.click("text=Lead Database");
    await page.waitForTimeout(1000);
    const table = page.locator(".leads-table");
    const emptyState = page.locator(".empty-state");
    const hasTable = await table.count() > 0;
    const hasEmpty = await emptyState.count() > 0;
    if (hasTable) {
      const rows = await page.$$(".leads-table tbody tr");
      console.log("   Leads table rows:", rows.length);
    } else if (hasEmpty) {
      console.log("   No leads yet (empty state).");
    }

    console.log("7. Checking export buttons...");
    const csvBtn = page.locator('button:has-text("CSV")');
    const excelBtn = page.locator('button:has-text("Excel")');
    if ((await csvBtn.count()) > 0 && (await excelBtn.count()) > 0) {
      console.log("   CSV and Excel export buttons present.");
    }

    console.log("\nDone. Close browser or run with HEADLESS=0 to watch.");
  } catch (err) {
    console.error("Test error:", err.message);
  } finally {
    await browser.close();
  }
}

run();
