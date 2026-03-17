const { chromium } = require("playwright");
const { scrapeProductHunt } = require("./scrapers/productHunt");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const leads = await scrapeProductHunt(page, { serviceType: "website-dev", leadType: "hot" });
  console.log("Product Hunt found leads:", leads.length);
  if (leads.length > 0) {
      console.log("Sample:", leads[0]);
  }
  await browser.close();
})();
