const { chromium } = require("playwright");
const { scrapeGoogleMaps } = require("./scrapers/googleMaps");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const leads = await scrapeGoogleMaps(page, { serviceType: "website-dev", leadType: "hot" });
  console.log("Found leads length:", leads.length);
  if (leads.length > 0) {
      console.log("Sample lead:", leads[0]);
  }
  await browser.close();
})();
