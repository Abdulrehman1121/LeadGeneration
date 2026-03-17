// debugYelp.js — run: node debugYelp.js
const { chromium } = require("playwright");

async function debug() {
  const browser = await chromium.launch({ headless: true });

  const tests = [
    {
      name: "Yelp Mobile",
      url: "https://m.yelp.com/search?find_desc=restaurants&find_loc=New+York",
    },
    {
      name: "Yelp GraphQL",
      url: "https://www.yelp.com/search?find_desc=web+design+agency&find_loc=New+York&attrs=",
    },
    {
      name: "Yelp Business Category Direct",
      url: "https://www.yelp.com/c/new-york/web-design",
    },
    {
      name: "Yelp JSON endpoint",
      url: "https://www.yelp.com/search?find_desc=web+design&find_loc=New+York&start=0&attrs=&ajax=1",
    },
  ];

  for (const test of tests) {
    console.log(`\n${"=".repeat(50)}`);
    console.log(`Testing: ${test.name}`);
    console.log(`URL: ${test.url}`);

    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/605.1.15",
      viewport: { width: 390, height: 844 },
      locale: "en-US",
    });

    const page = await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => undefined });
    });

    try {
      await page.goto(test.url, { waitUntil: "domcontentloaded", timeout: 25000 });
      await page.waitForTimeout(3000);

      const title = await page.title();
      const content = await page.content();
      const hasCaptcha = content.toLowerCase().includes("captcha");
      const hasBlock =
        title.toLowerCase().includes("moment") ||
        title.toLowerCase().includes("attention") ||
        title.toLowerCase().includes("yelp.com");

      // Check for biz links
      const bizLinks = await page
        .$$eval('a[href*="/biz/"]', (els) =>
          els
            .slice(0, 5)
            .map((el) => ({
              href: el.href.substring(0, 80),
              text: el.textContent.trim().substring(0, 40),
            }))
        )
        .catch(() => []);

      // Sample classes
      const classes = await page
        .$$eval("[class]", (els) =>
          [
            ...new Set(
              els
                .slice(0, 60)
                .map((el) => el.className.split(" ")[0])
                .filter(Boolean)
            ),
          ].slice(0, 15)
        )
        .catch(() => []);

      // Page HTML snippet
      const snippet = content.substring(0, 300);

      console.log({
        title,
        hasCaptcha,
        hasBlock,
        bizLinks,
        classes,
        snippet,
      });
    } catch (err) {
      console.log("ERROR:", err.message);
    }

    await context.close();
  }

  await browser.close();
  console.log("\n=== Debug complete ===");
}

debug().catch(console.error);