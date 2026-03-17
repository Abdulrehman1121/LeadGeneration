// scrapers/productHunt.js
// Hacker News Show HN posts via Firebase API

async function scrapeProductHunt(page, { serviceType, leadType }) {
  const leads = [];
  if (leadType !== 'hot') return leads;

  const query = encodeURIComponent(`"looking for" ${serviceType}`);
  const url = `https://www.google.com/search?q=site:producthunt.com/discussions+${query}`;

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForTimeout(2000);

    // Handle Google Cookie Consent
    try {
      const consentSelectors = ['button:has-text("Accept all")', 'button:has-text("I agree")', '#L2AGLb'];
      for (const sel of consentSelectors) {
        if (await page.$(sel)) {
          await page.click(sel);
          await page.waitForTimeout(1000);
          break;
        }
      }
    } catch (e) {}

    const results = await page.evaluate(() => {
      const items = [];
      const links = document.querySelectorAll('div.g, div.tF2Cxc, .yuRUbf');
      links.forEach(link => {
        const h3 = link.querySelector('h3');
        const title = h3?.innerText;
        const a = link.querySelector('a');
        const url = a?.href;
        const snippet = link.querySelector('.VwiC3b, .st, .IsZ6hd')?.innerText;
        
        if (title && url && url.includes('producthunt.com')) {
          items.push({
            companyName: title.split(/[:|-]/)[0].trim(),
            intentSignal: snippet || title,
            sourceLink: url,
            sourcePlatform: 'product-hunt'
          });
        }
      });
      return items;
    });

    for (const res of results) {
      leads.push({
        ...res,
        industry: serviceType,
        location: 'Remote/Global'
      });
    }
  } catch (err) {
    console.error('Product Hunt Discussions failed:', err.message);
  }

  return leads;
}

module.exports = { scrapeProductHunt };