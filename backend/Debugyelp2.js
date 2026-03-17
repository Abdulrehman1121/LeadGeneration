// debugYelp2.js — run: node debugYelp2.js
const { chromium } = require("playwright");

async function debug() {
  const browser = await chromium.launch({ headless: true });

  const tests = [
    {
      name: "Yelp Sitemap Index",
      url: "https://www.yelp.com/sitemap.xml",
    },
    {
      name: "Yelp Business Direct Page",
      url: "https://www.yelp.com/biz/apple-new-york",
    },
    {
      name: "Yelp NYC Web Design category",
      url: "https://www.yelp.com/search?find_desc=web+design&find_loc=New+York+NY",
      // use real desktop Chrome fingerprint
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
      extraHeaders: {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Accept-Encoding": "gzip, deflate, br",
        "Cache-Control": "no-cache",
        "Pragma": "no-cache",
        "Sec-Ch-Ua": '"Google Chrome";v="123", "Not:A-Brand";v="8"',
        "Sec-Ch-Ua-Mobile": "?0",
        "Sec-Ch-Ua-Platform": '"Windows"',
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Upgrade-Insecure-Requests": "1",
      }
    },
    {
      name: "Yelp via Google Cache",
      url: "https://webcache.googleusercontent.com/search?q=cache:yelp.com/search?find_desc=web+design+agency+find_loc=New+York",
    },
    {
      name: "AllBiz directory",
      url: "https://www.allbiz.com/en/search?q=web+design+agency+New+York",
    },
    {
      name: "Manta business directory",
      url: "https://www.manta.com/search?search_source=nav&q=web+design+agency",
    },
    {
      name: "Hotfrog business directory",
      url: "https://www.hotfrog.com/search/new-york/web-design",
    },
    {
      name: "Foursquare places",
      url: "https://foursquare.com/explore?near=New+York&q=web+design+agency",
    },
  ];

  for (const test of tests) {
    console.log(`\n${"=".repeat(50)}`);
    console.log(`Testing: ${test.name}`);

    const context = await browser.newContext({
      userAgent: test.userAgent || "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
      viewport: { width: 1280, height: 800 },
      locale: "en-US",
      extraHTTPHeaders: test.extraHeaders || {},
    });

    const page = await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => undefined });
      window.chrome = { runtime: {} };
    });

    try {
      await page.goto(test.url, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(2500);

      const title = await page.title();
      const content = await page.content();
      const hasCaptcha = content.toLowerCase().includes("captcha") || content.toLowerCase().includes("dd={");
      const isBlocked = title.toLowerCase().includes("moment") || title === "yelp.com" || title === test.name.split(" ")[0].toLowerCase() + ".com";

      // Look for any business/company links
      const anyLinks = await page.$$eval("a[href]", els =>
        els.filter(el => {
          const h = el.href;
          return h && !h.includes("javascript") && el.textContent.trim().length > 2;
        }).slice(0, 8).map(el => ({
          href: el.href.substring(0, 70),
          text: el.textContent.trim().substring(0, 40),
        }))
      ).catch(() => []);

      console.log({ title, hasCaptcha, isBlocked, links: anyLinks });
    } catch (err) {
      console.log("ERROR:", err.message.substring(0, 100));
    }

    await context.close();
  }

  await browser.close();
  console.log("\n=== Debug complete ===");
}

debug().catch(console.error);