const { chromium } = require("playwright");
const { scrapeReddit } = require("./scrapers/reddit");

async function test() {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  
  console.log("Starting Reddit scrape...");
  const leads = await scrapeReddit(page, {
    leadType: 'hot',
    serviceType: 'website-dev'
  });
  
  console.log("Found leads:", leads.length);
  leads.forEach((l, i) => console.log(`${i+1}: ${l.companyName} (${l.contactPerson || 'No Person'}) - ${l.website || 'No Website'} - ${l.sourceLink}`));
  
  await browser.close();
}

test().catch(console.error);
