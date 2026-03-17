const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  await page.goto("https://www.producthunt.com/", { waitUntil: "domcontentloaded", timeout: 25000 });
  await page.waitForTimeout(5000);
  
  const content = await page.content();
  console.log("Page size:", content.length);
  
  const items = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('[data-test="post-item"], .styles_postItem__')).length;
  });
  console.log("Items found with old selectors:", items);
  
  if (items === 0) {
      // Find what links are on the page
      const links = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('a[href*="/posts/"]')).length;
      });
      console.log("Found a[href*='/posts/'] links:", links);
      
      if (links > 0) {
          const sample = await page.evaluate(() => {
              const a = document.querySelector('a[href*="/posts/"]');
              if (!a) return null;
              // Walk up parents
              let curr = a;
              for(let i=0; i<4; i++) {
                  if (curr.parentElement) curr = curr.parentElement;
              }
              return curr.outerHTML.substring(0, 1000);
          });
          console.log("Sample parent:", sample);
      }
  }

  await browser.close();
})();
