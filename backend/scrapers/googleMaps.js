// scrapers/googleMaps.js

function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min) + min);
}

const SERVICE_QUERIES = {
  "website-dev": ["web design agency", "web development company", "digital agency"],
  "mobile-app": ["mobile app development company", "app developers"],
  "saas": ["software company", "saas company", "tech startup"],
  "saas-dev": ["software company", "tech startup"],
  "ui-ux": ["UI UX design agency", "design agency"],
  "seo": ["SEO agency", "digital marketing agency"],
  "digital-marketing": ["digital marketing agency", "marketing firm"],
  "ai-automation": ["automation agency", "tech consulting"],
  "chatbot": ["software company", "digital agency"],
  "erp-crm": ["IT consulting", "enterprise software company"],
  "branding": ["branding agency", "creative agency"],
  "ml": ["AI company", "data science agency", "machine learning"],
  "machine-learning": ["AI company", "data science agency"],
  "social-media": ["social media agency", "marketing agency"],
};

async function scrapeGoogleMaps(page, { serviceType, services, mergedIndustries, leadType, niche, location }) {
  const leads = [];
  
  // Rule 10: Keywords derived from selected service industries or specific niche
  const searchQueries = [];
  if (leadType === 'cold' && location) {
    const industries = (niche && niche.trim() !== '') ? [niche.trim()] : (mergedIndustries || ["business"]);
    industries.forEach(ind => {
      searchQueries.push(`${ind} in ${location}`);
    });
  } else {
    // Hot leads or default
    const queries = SERVICE_QUERIES[serviceType] || ["small businesses"];
    searchQueries.push(queries[Math.floor(Math.random() * queries.length)]);
  }

  try {
    // Process each query until we have enough potential leads (quota handled in orchestrator)
    for (const query of searchQueries.slice(0, 5)) { // Limit queries per platform job
      console.log(`Searching Maps for: ${query}`);
      const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(query)}`;
      
      try {
        await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 45000 });
        
        // Consent dialog
        try {
          const consentBtn = await page.$('form[action*="consent"] button');
          if (consentBtn) await consentBtn.click();
        } catch (e) {}

        await page.waitForTimeout(3000);

        // Scroll for results
        await page.evaluate(async () => {
          const feed = document.querySelector('[role="feed"]');
          if (feed) {
            for (let i = 0; i < 5; i++) {
              feed.scrollTop += 5000;
              await new Promise(r => setTimeout(r, 1000));
            }
          }
        });

        const itemSelector = 'a.hfpxzc';
        const businesses = await page.$$eval(itemSelector, (els) => {
          return els.map(el => {
            const link = el.href;
            const parent = el.closest('div[role="article"]') || el.parentElement;
            
            // Name extraction
            const name = parent?.querySelector('.qBF1Pd')?.textContent?.trim() || 
                         el.getAttribute('aria-label') || 
                         "Business";

            // Better Review Count extraction
            // Usually looks like " (186) " or "186 reviews" inside aria-label
            const ariaLabel = parent?.getAttribute('aria-label') || "";
            const reviewMatch = ariaLabel.match(/([\d,]+)\s+reviews/i) || 
                               (parent?.querySelector('.Uy7Zud [aria-label*="reviews"]')?.textContent?.match(/([\d,]+)/));
            const reviewCount = reviewMatch ? reviewMatch[1].replace(/,/g, '') : "0";
            
            return { name, link, reviewCount };
          }).filter(b => b.link && b.link.includes('/maps/place/'));
        });

        // Rule 10 prioritization: Businesses without websites come first
        const limit = Math.min(businesses.length, 12);
        const seen = new Set();
        for (let i = 0; i < limit; i++) {
          const biz = businesses[i];
          if (seen.has(biz.link)) continue;
          seen.add(biz.link);

          try {
            await page.goto(biz.link, { waitUntil: "domcontentloaded", timeout: 20000 });
            await page.waitForTimeout(1500);

            const details = await page.evaluate(() => {
              // Better Phone extraction: check aria-label FIRST as it's the cleanest
              const phoneBtn = document.querySelector('button[data-tooltip*="phone"], button[data-item-id*="phone"], [aria-label*="Phone"], [href^="tel:"]');
              const aria = phoneBtn?.getAttribute('aria-label') || "";
              let phone = null;
              
              // Skip buttons that look like coordinates or timestamps in aria
              if (aria && !aria.match(/\d{4}-\d{2}-\d{2}/)) {
                const match = aria.match(/Phone:?\s*([\+\d\s\-.\(\)]+)/i);
                if (match) phone = match[1].trim();
              }
              
              if (!phone) {
                const text = phoneBtn?.textContent?.trim() || "";
                // Verify it looks like a phone number (numbers and symbols, no long decimal strings)
                if (text && text.match(/^[\d\s+\-.\(\)]{7,20}$/)) {
                  phone = text;
                }
              }
              
              // FALLBACK: Review count from detail page if list extraction failed
              const detailReviewBtn = document.querySelector('button[aria-label*="reviews"], span[aria-label*="reviews"]');
              const detailReviewMatch = detailReviewBtn?.getAttribute('aria-label')?.match(/([\d,]+)\s+reviews/i);
              const detailReviewCount = detailReviewMatch ? detailReviewMatch[1].replace(/,/g, '') : null;

              const website = document.querySelector('a[data-tooltip*="website"], a[data-item-id*="authority"], [aria-label*="Website"]')?.href;
              const address = document.querySelector('button[data-tooltip*="address"], button[data-item-id*="address"], [aria-label*="Address"]')?.textContent?.trim();
              const category = document.querySelector('button[jsaction*="category"], [data-item-id="address"] + div button')?.textContent?.trim();
              const isOpen = !document.body.innerText.includes("Permanently closed") && !document.body.innerText.includes("Temporarily closed");

              return { phone, website, address, category: category || "Business", isOpen, detailReviewCount };
            });

            if (!details.isOpen) continue;

            const reviewCount = parseInt(details.detailReviewCount || biz.reviewCount || "0");
            
            // Strict Phone cleanup: ignore anything that doesn't look like a real number (min 7 digits)
            let cleanPhone = details.phone ? details.phone.replace(/[^\d+]/g, '').trim() : null;
            if (cleanPhone && (cleanPhone.length < 7 || cleanPhone.length > 16)) {
               cleanPhone = null; // discard coordinate junk or timestamps
            } else if (details.phone) {
               cleanPhone = details.phone.replace(/[^\d+()\-\s]/g, '').trim();
            }

            const website = (details.website && !details.website.includes('google.com')) ? details.website : null;

            // Rule 10 Signals
            const signals = [];
            if (!website) signals.push("no website listed");
            if (reviewCount < 5) signals.push("low review count");

            leads.push({
              companyName: biz.name,
              contactPhone: cleanPhone,
              website,
              location: details.address || location,
              industry: details.category || query.split(' in ')[0],
              intentSignal: signals.length > 0 ? signals.join(", ") : `Local business in ${location}`,
              sourcePlatform: 'Google Maps',
              sourceLink: biz.link,
              coldSignals: signals
            });

          } catch (e) {
            console.error(`Failed: ${biz.name}`, e.message);
          }
        }
      } catch (err) {
        console.error(`Query failed: ${query}`, err.message);
      }
    }
  } catch (err) {
    console.error('Google Maps error:', err.message);
  }

  return leads;
}

module.exports = { scrapeGoogleMaps };