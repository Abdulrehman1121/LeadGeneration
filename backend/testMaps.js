const { chromium } = require("playwright");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  await page.goto("https://www.google.com/maps/search/web+developer+needed", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(5000);
  
  const content = await page.content();
  console.log("Page size:", content.length);
  
  const articles = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('a[href*="/maps/place/"]')).length;
  });
  console.log("Place links found:", articles);
  
  const links = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('a')).map(a => a.href).filter(href => href.includes('/maps/place/')).slice(0, 5);
  });
  console.log("Example links:", links);
  
  await browser.close();
})();
