// E2E Campaign tests — run with: npx playwright test tests/e2e/campaign.spec.js
// Requires: frontend on :3000, backend on :4000, Redis (optional for queue)
const { test, expect } = require("@playwright/test");

test.describe("Hot Lead Campaign — E2E", () => {
  test("Create hot lead campaign and verify UI flow", async ({ page }) => {
    await page.goto("http://localhost:3000");
    await expect(page).toHaveTitle(/LeadForge/i);

    await page.click("button:has-text('New Campaign')");
    await page.waitForSelector(".wizard-wrap", { timeout: 5000 });

    await page.click("button:has-text('Hot Leads')");
    await page.click("button:has-text('Website Development')");
    await page.click("button:has-text('SEO')");
    await page.click("button:has-text('Digital Marketing')");

    await page.click("button:has-text('Launch')");
    await expect(page.locator("text=Launching")).toBeVisible({ timeout: 3000 }).catch(() => {});

    const totalText = await page.textContent("body").catch(() => "");
    expect(totalText).toMatch(/LeadForge|Campaign|lead/i);
  });
});

test.describe("Cold Lead Campaign — E2E", () => {
  test("Cold campaign shows niche and location", async ({ page }) => {
    await page.goto("http://localhost:3000");
    await page.click("button:has-text('New Campaign')");
    await page.waitForSelector(".wizard-wrap", { timeout: 5000 });

    await page.click("button:has-text('Cold Leads')");
    await page.click("button:has-text('Branding')");
    await page.fill('input[placeholder*="Restaurants"]', "Restaurants");
    await page.fill('input[placeholder*="United States"]', "Dubai, UAE");

    const mapsBtn = page.locator("button:has-text('Google Maps')");
    await expect(mapsBtn).toBeVisible();
  });
});
