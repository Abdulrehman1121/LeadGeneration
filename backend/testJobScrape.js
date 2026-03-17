const { chromium } = require("playwright");
const { scrapeIndeed } = require("./scrapers/indeed");

async function test() {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  
  console.log("Starting Job Boards (Indeed/RemoteOK) scrape...");
  const leads = await scrapeIndeed(page, {
    leadType: 'hot',
    serviceType: 'website-dev'
  });
  
  console.log("Found leads:", leads.length);
  leads.forEach((l, i) => console.log(`${i+1}: ${l.companyName} - ${l.website || 'No Website'} - ${l.sourceLink}`));
  
  await browser.close();
}

test().catch(console.error);
