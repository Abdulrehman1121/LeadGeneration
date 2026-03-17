// quick manual test harness for platform scrapers
const { chromium } = require('playwright');
const { scrapeReddit } = require('./scrapers/reddit');

// random UA util (same as worker)
function randomUserAgent() {
  const agents = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36",
  ];
  return agents[Math.floor(Math.random() * agents.length)];
}
const { scrapeGoogleMaps } = require('./scrapers/googleMaps');
const { scrapeProductHunt } = require('./scrapers/productHunt');
const { scrapeIndeed } = require('./scrapers/indeed');
const { scrapeCrunchbase } = require('./scrapers/crunchbase');
const { scrapeYelp } = require('./scrapers/yelp');

(async () => {
  const browser = await chromium.launch({ headless: false, args: ['--no-sandbox'] });

  // run each scraper in its own context/page so state doesn't bleed

  const tests = [
    { name: 'reddit', fn: scrapeReddit },
    { name: 'google-maps', fn: scrapeGoogleMaps },
    { name: 'product-hunt', fn: scrapeProductHunt },
    { name: 'indeed', fn: scrapeIndeed },
    { name: 'crunchbase', fn: scrapeCrunchbase },
    { name: 'yelp', fn: scrapeYelp },
  ];

  for (const test of tests) {
    console.log(`\n=== testing ${test.name} ===`);
    const ctx = await browser.newContext({ userAgent: randomUserAgent() });
    const page = await ctx.newPage();
    try {
      const leads = await test.fn(page, { serviceType: 'website-dev', leadType: 'cold' });
      console.log(`${test.name} returned ${leads.length} leads`);
      console.dir(leads.slice(0,5), { depth: 3 });
    } catch (e) {
      console.error(`${test.name} threw`, e);
    }
    await ctx.close();
    // small delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 2000));
  }

  await browser.close();
})();