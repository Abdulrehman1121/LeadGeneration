const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  await page.goto("https://www.google.com/maps/search/web+developer+needed", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(5000); // give maps time to render
  
  const articles = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('[role="article"], [data-result-index], .Nv2PK')).length;
  });
  console.log("Original selector count:", articles);
  
  // if 0, then we need a new selector. Let's dump the HTML of a result finding it via the link.
  if (articles === 0) {
      const parentHTML = await page.evaluate(() => {
          const firstLink = document.querySelector('a[href*="/maps/place/"]');
          if (!firstLink) return null;
          // go up a few levels to find the container
          return firstLink.parentElement.parentElement.parentElement.outerHTML.substring(0, 1000);
      });
      console.log("First card HTML sample:", parentHTML);
  } else {
      console.log("Selector still valid.");
  }
  
  await browser.close();
})();
