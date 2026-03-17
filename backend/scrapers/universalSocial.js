// scrapers/universalSocial.js
// Uses Google dorking to find "Hot Lead" posts across LinkedIn, Twitter, Facebook, etc.
// Avoids login walls by using search engine indexing.

const BUYER_PATTERNS = [
  "looking for", "need a", "hiring a", "can someone recommend",
  "seeking a", "developer wanted", "help with building",
  "quote for", "anyone know a good", "budget for my",
  "urgently need", "want to build a", "looking to hire",
  "can anyone recommend", "recommend a company", "hire a developer",
  "need help with my website", "looking for an agency"
];

const SERVICE_MAP = {
  "website-dev": "website developer web design agency",
  "mobile-app": "mobile app developer app development",
  "saas-dev": "saas builder software startup",
  "ui-ux": "ui ux designer product design",
  "seo": "seo expert search optimization",
  "digital-marketing": "digital marketing advertising agency",
  "ai-automation": "ai automation zapier pabbly expert",
  "chatbot": "chatbot developer openai assistant ai support",
  "erp-crm": "crm erp salesforce hubspot software",
  "branding": "branding agency logo design",
  "ml": "machine learning developer",
  "social-media": "social media marketing manager"
};

const SOCIAL_SITES = [
  "linkedin.com/posts",
  "twitter.com",
  "facebook.com/groups",
  "reddit.com",
  "indiehackers.com",
  "producthunt.com/discussions",
  "startup.com",
  "wellfound.com/jobs"
];

async function scrapeUniversalSocial(page, options) {
  const { serviceType, leadType } = options;
  const leads = [];
  if (leadType !== 'hot') return leads;

  const serviceTerms = SERVICE_MAP[serviceType] || serviceType;
  // Combine 3 random patterns with OR
  const patterns = BUYER_PATTERNS.sort(() => 0.5 - Math.random()).slice(0, 3);
  const patternQuery = `("${patterns.join('" OR "')}")`;
  
  // Rule: Only search the site passed by the orchestrator
  const targetSite = options.platformSite || SOCIAL_SITES.find(s => s.includes(options.platform));

  if (!targetSite) {
    console.warn(`[UniversalSocial] No target site found for platform: ${options.platform}`);
    return leads;
  }
  
  const site = targetSite;
  let query = `site:${site} ${patternQuery} ${serviceTerms}`;
  let items = await executeSearch(page, query, site);

  // Fallback: simpler search if dorking fails
  if (items.length === 0) {
    query = `site:${site} "hiring" ${serviceTerms.split(' ')[0]}`;
    items = await executeSearch(page, query, site);
  }

  console.log(`Found ${items.length} items for ${site}`);
  for (const res of items) {
    // Basic cleanup: if it looks like a person's name (2-3 words) we'll use it as contact person
    const words = res.companyName.split(' ');
    if (words.length <= 3) {
      res.contactPerson = res.companyName;
    }
    
    leads.push({
      ...res,
      industry: serviceType,
      location: 'Global / Remote'
    });
  }

  return leads;
}

async function executeSearch(page, query, site) {
  // ATTEMPT 1: Google
  const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  console.log(`Searching Google: ${query}`);
  try {
    await page.goto(googleUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(1500);

    // Handle Google Cookie Consent
    try {
      const btn = await page.$('button:has-text("Accept all"), button:has-text("I agree"), #L2AGLb');
      if (btn) { await btn.click(); await page.waitForTimeout(1000); }
    } catch (e) {}

    const results = await page.evaluate((platformName) => {
      const links = document.querySelectorAll('div.g, div.tF2Cxc, .yuRUbf, div[data-sokp]');
      const items = [];
      links.forEach(link => {
        const h3 = link.querySelector('h3');
        const title = h3?.innerText;
        const a = link.querySelector('a');
        const url = a?.href;
        const snippet = link.querySelector('.VwiC3b, .st, .IsZ6hd, .L5w01b, span.aCOpRe')?.innerText;
        
        if (title && url && url.includes('http') && !url.includes('google.com')) {
          let companyName = title.split(/[-|:]/)[0].trim();
          if (companyName.length > 50) companyName = companyName.substring(0, 47) + "...";
          items.push({ companyName, intentSignal: snippet || title, sourceLink: url, sourcePlatform: platformName });
        }
      });
      return items;
    }, site.split('.')[0]);

    if (results.length > 0) return results;
  } catch (err) {
    console.error(`Google Search for ${site} failed:`, err.message);
  }

  // ATTEMPT 2: DuckDuckGo (Fallback)
  const ddgUrl = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
  console.log(`Searching DuckDuckGo (Fallback): ${query}`);
  try {
    await page.goto(ddgUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(2000);
    return await page.evaluate((platformName) => {
      const results = [];
      const links = document.querySelectorAll('li[data-layout="organic"], div.result');
      links.forEach(link => {
        const h2 = link.querySelector('h2');
        const title = h2?.innerText;
        const a = link.querySelector('a[data-testid="result-title-a"]');
        const url = a?.href;
        const snippet = link.querySelector('.result__snippet, [data-testid="result-snippet"]')?.innerText;
        
        if (title && url) {
          let companyName = title.split(/[-|:]/)[0].trim();
          results.push({ companyName, intentSignal: snippet || title, sourceLink: url, sourcePlatform: platformName });
        }
      });
      return results;
    }, site.split('.')[0]);
  } catch (err) {
    console.error(`DuckDuckGo Search for ${site} failed:`, err.message);
    return [];
  }
}
module.exports = { scrapeUniversalSocial };
