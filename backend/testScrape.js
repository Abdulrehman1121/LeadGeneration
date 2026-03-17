const { chromium } = require("playwright");
const { scrapeGoogleMaps } = require("./scrapers/googleMaps");

async function test() {
  const browser = await chromium.launch({ headless: false }); // Running headful to see what's happening
  const page = await browser.newPage();
  
  console.log("Starting scrape...");
  const leads = await scrapeGoogleMaps(page, {
    leadType: 'cold',
    niche: 'Dental Clinics',
    location: 'New York'
  });
  
  console.log("Found leads:", leads.length);
  leads.forEach((l, i) => console.log(`${i+1}: ${l.companyName} - ${l.website || 'No Website'} - ${l.contactPhone || 'No Phone'}`));
  
  await browser.close();
}

test().catch(console.error);
