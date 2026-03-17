const { chromium } = require("playwright");
const { scrapeUniversalSocial } = require("./scrapers/universalSocial");

async function test() {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  
  console.log("Starting Universal Social scrape...");
  const leads = await scrapeUniversalSocial(page, {
    leadType: 'hot',
    serviceType: 'website-dev'
  });
  
  console.log("Found leads:", leads.length);
  leads.forEach((l, i) => console.log(`${i+1}: ${l.companyName} - ${l.sourcePlatform} - ${l.sourceLink}`));
  
  await browser.close();
}

test().catch(console.error);
