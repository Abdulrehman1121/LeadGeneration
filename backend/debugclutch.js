// debugClutch.js — node debugClutch.js
const { chromium } = require("playwright");

async function debug() {
  const browser = await chromium.launch({ headless: true });

  const context = await browser.newContext({
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    viewport: { width: 1280, height: 800 },
    locale: "en-US",
  });

  const page = await context.newPage();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => undefined });
    window.chrome = { runtime: {} };
  });

  await page.goto("https://clutch.co/web-designers/new-york", {
    waitUntil: "domcontentloaded",
    timeout: 25000,
  });
  await page.waitForTimeout(4000);

  // Scroll to load more
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(2000);

  console.log("Title:", await page.title());

  // Find all company profile links
  const companyLinks = await page.$$eval('a[href*="/profile/"]', els =>
    els.slice(0, 10).map(el => ({
      href: el.href,
      text: el.textContent.trim().substring(0, 60),
    }))
  );
  console.log("\nCompany /profile/ links:", JSON.stringify(companyLinks, null, 2));

  // Find provider cards
  const providerCards = await page.$$eval('[class*="provider"], [class*="company"], [class*="firm"], li[id*="provider"]', els =>
    els.slice(0, 5).map(el => ({
      tag: el.tagName,
      className: el.className.substring(0, 60),
      text: el.textContent.trim().substring(0, 100),
    }))
  );
  console.log("\nProvider cards:", JSON.stringify(providerCards, null, 2));

  // Sample all unique class names on the page
  const classes = await page.$$eval("[class]", els =>
    [...new Set(els.map(el => el.className.split(" ")[0]).filter(Boolean))].slice(0, 40)
  );
  console.log("\nTop classes:", classes);

  // Find any links with company-like text
  const allLinks = await page.$$eval("a[href]", els =>
    els.filter(el => {
      const t = el.textContent.trim();
      const h = el.href;
      return t.length > 3 && t.length < 50 && h.includes("clutch.co") && !h.includes("javascript");
    }).slice(0, 20).map(el => ({
      href: el.href.substring(0, 80),
      text: el.textContent.trim(),
    }))
  );
  console.log("\nAll Clutch links:", JSON.stringify(allLinks, null, 2));

  await browser.close();
}

debug().catch(console.error);