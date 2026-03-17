// debugYelp3.js — node debugYelp3.js
const { chromium } = require("playwright");

async function debug() {
  const browser = await chromium.launch({ headless: true });

  const tests = [
    { name: "Yellow Pages", url: "https://www.yellowpages.com/search?search_terms=web+design+agency&geo_location_terms=New+York%2C+NY" },
    { name: "BBB (Better Business Bureau)", url: "https://www.bbb.org/search?find_text=web+design&find_loc=New+York%2C+NY" },
    { name: "Clutch.co", url: "https://clutch.co/web-designers/new-york" },
    { name: "UpCity", url: "https://upcity.com/local-marketing-agencies/new-york-ny" },
    { name: "Expertise.com", url: "https://expertise.com/ny/new-york/web-design" },
    { name: "Bark.com", url: "https://www.bark.com/en/us/web-designers/new-york/" },
  ];

  for (const test of tests) {
    console.log(`\n${"=".repeat(50)}`);
    console.log(`Testing: ${test.name}`);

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

    try {
      await page.goto(test.url, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(3000);

      const title = await page.title();
      const content = await page.content();
      const hasCaptcha = content.toLowerCase().includes("captcha") || content.includes("dd={");
      const isCloudflare = title === "Just a moment..." || title.endsWith(".com");

      // Look for business/company name links
      const bizLinks = await page.$$eval("a[href]", els =>
        els.filter(el => {
          const t = el.textContent.trim();
          const h = el.href;
          return t.length > 3 && t.length < 60 && h && !h.includes("javascript");
        }).slice(0, 8).map(el => ({
          href: el.href.substring(0, 70),
          text: el.textContent.trim().substring(0, 50),
        }))
      ).catch(() => []);

      console.log({ title, hasCaptcha, isCloudflare, bizLinks });
    } catch (err) {
      console.log("ERROR:", err.message.substring(0, 100));
    }

    await context.close();
  }

  await browser.close();
  console.log("\n=== Done ===");
}

debug().catch(console.error);