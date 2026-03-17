// debugScrapers.js — paste in backend folder and run: node debugScrapers.js
const { chromium } = require("playwright");

async function debug() {
  const browser = await chromium.launch({ headless: true });

  const tests = [
    {
      name: "Product Hunt",
      url: "https://www.producthunt.com/",
      check: async (page) => {
        const links = await page.$$eval('a[href*="/posts/"]', els =>
          els.slice(0, 5).map(el => ({ href: el.href, text: el.textContent.trim().substring(0, 50) }))
        );
        const allClasses = await page.$$eval('[class]', els =>
          [...new Set(els.slice(0, 50).map(el => el.className.split(' ')[0]))].filter(Boolean).slice(0, 20)
        );
        return { links, sampleClasses: allClasses };
      }
    },
    {
      name: "Yelp",
      url: "https://www.yelp.com/search?find_desc=restaurants&find_loc=New+York",
      check: async (page) => {
        const bizLinks = await page.$$eval('a[href*="/biz/"]', els =>
          els.slice(0, 5).map(el => ({ href: el.href.substring(0, 80), text: el.textContent.trim().substring(0, 50) }))
        );
        const title = await page.title();
        const hasCaptcha = (await page.content()).toLowerCase().includes('captcha');
        return { title, hasCaptcha, bizLinks };
      }
    },
    {
      name: "Indeed RSS",
      url: "https://www.indeed.com/rss?q=web+developer&limit=10",
      check: async (page) => {
        const title = await page.title();
        const content = await page.content();
        const hasItems = content.includes('<item>') || content.includes('<item ');
        const hasCaptcha = content.toLowerCase().includes('captcha') || content.toLowerCase().includes('robot');
        const snippet = content.substring(0, 500);
        return { title, hasItems, hasCaptcha, snippet };
      }
    },
    {
      name: "Crunchbase Hub",
      url: "https://www.crunchbase.com/hub/web-development-companies",
      check: async (page) => {
        const title = await page.title();
        const orgLinks = await page.$$eval('a[href*="/organization/"]', els =>
          els.slice(0, 5).map(el => ({ href: el.href.substring(0, 80), text: el.textContent.trim().substring(0, 50) }))
        );
        const hasCaptcha = (await page.content()).toLowerCase().includes('captcha');
        return { title, hasCaptcha, orgLinks };
      }
    },
  ];

  for (const test of tests) {
    console.log(`\n${'='.repeat(50)}`);
    console.log(`Testing: ${test.name}`);
    console.log(`URL: ${test.url}`);
    const context = await browser.newContext({
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });

    try {
      await page.goto(test.url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(3000);
      const result = await test.check(page);
      console.log("Result:", JSON.stringify(result, null, 2));
    } catch (err) {
      console.log("ERROR:", err.message);
    }

    await context.close();
  }

  await browser.close();
  console.log("\n=== Debug complete ===");
}

debug().catch(console.error);