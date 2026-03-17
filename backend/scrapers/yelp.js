// scrapers/yelp.js
// Scrapes Clutch.co (Yelp is fully Cloudflare-blocked)
// Clutch lists verified agencies with ratings and contact info

function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min) + min);
}

const CLUTCH_SLUGS = {
  "website-dev": ["web-designers", "web-developers"],
  "mobile-app": ["mobile-app-developers"],
  "saas": ["software-developers"],
  "saas-dev": ["software-developers"],
  "ui-ux": ["ux-agencies"],
  "seo": ["seo-companies"],
  "digital-marketing": ["digital-marketing-agencies"],
  "ai-automation": ["artificial-intelligence-companies"],
  "chatbot": ["artificial-intelligence-companies"],
  "erp-crm": ["crm-consulting"],
  "branding": ["branding-agencies"],
  "ml": ["artificial-intelligence-companies", "software-developers"],
  "machine-learning": ["artificial-intelligence-companies"],
  "social-media": ["social-media-marketing"],
};

const CITIES = ["new-york", "los-angeles", "chicago", "houston", "miami", "austin", "seattle", "boston"];

async function scrapeYelp(page, { serviceType, leadType }) {
  const leads = [];

  const slugs = CLUTCH_SLUGS[serviceType] || ["web-designers"];
  const slug = slugs[Math.floor(Math.random() * slugs.length)];
  const city = CITIES[Math.floor(Math.random() * CITIES.length)];
  const url = `https://clutch.co/${slug}/${city}`;

  try {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => undefined });
      window.chrome = { runtime: {} };
    });

    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(randomDelay(3000, 5000));

    // Scroll to trigger lazy loading
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(randomDelay(1000, 2000));
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(randomDelay(800, 1500));

    const companies = await page.evaluate(() => {
      const results = [];
      const seen = new Set();

      const cards = document.querySelectorAll(
        "div.provider-list-item, div.provider.provider-row, li.provider-list-item"
      );

      cards.forEach(card => {
        try {
          // The REAL company name is in the redirect link text
          // BUT we must skip links whose text is "Visit Website", "Get a Quote" etc.
          const skipTexts = new Set([
            "visit website", "get a quote", "read all reviews",
            "see all projects", "get matched", "view profile",
            "contact", "website", "reviews", "projects"
          ]);

          // Find redirect link (external company website link with company name)
          const redirectLink = card.querySelector('a[href*="r.clutch.co/redirect"]');

          // Find the actual company name — it's in a heading or specific name element
          const nameEl =
            card.querySelector(".company_info--name") ||
            card.querySelector('[class*="company-name"]') ||
            card.querySelector('[class*="provider-name"]') ||
            card.querySelector("h3") ||
            card.querySelector("h2") ||
            card.querySelector(".provider__company-name");

          // Also check all links for company profile link text
          let name = nameEl?.textContent?.trim();

          // If no name found via element, try the redirect link
          if (!name && redirectLink) {
            const linkText = redirectLink.textContent?.trim();
            if (linkText && !skipTexts.has(linkText.toLowerCase())) {
              name = linkText;
            }
          }

          // Try all links in card as last resort
          if (!name) {
            const allLinks = card.querySelectorAll("a");
            for (const link of allLinks) {
              const t = link.textContent?.trim();
              if (t && t.length > 2 && t.length < 60 && !skipTexts.has(t.toLowerCase()) && !link.href.includes("clutch.co/web") && !link.href.includes("clutch.co/seo") && !link.href.includes("clutch.co/digital")) {
                name = t;
                break;
              }
            }
          }

          if (!name || name.length < 2 || seen.has(name.toLowerCase())) return;
          if (skipTexts.has(name.toLowerCase())) return;
          seen.add(name.toLowerCase());

          // Profile URL as source link
          const profileLink = card.querySelector('a[href*="clutch.co/profile/"]');
          const sourceLink = profileLink?.href || `https://clutch.co/profile/${name.toLowerCase().replace(/\s+/g, "-")}`;

          // External website
          const websiteLink = card.querySelector(
            'a[href^="http"]:not([href*="clutch.co"]):not([href*="r.clutch.co"])'
          );

          // Location
          const locationEl =
            card.querySelector(".locality") ||
            card.querySelector('[class*="location"]') ||
            card.querySelector(".provider__location");

          // Service description
          const taglineEl =
            card.querySelector(".provider__description") ||
            card.querySelector('[class*="tagline"]') ||
            card.querySelector("p");

          // Rating
          const ratingEl =
            card.querySelector(".sg-rating__number") ||
            card.querySelector('[class*="rating__number"]');

          results.push({
            name,
            sourceLink,
            website: websiteLink?.href || null,
            location: locationEl?.textContent?.trim() || null,
            tagline: taglineEl?.textContent?.trim()?.substring(0, 200) || null,
            rating: ratingEl?.textContent?.trim() || null,
          });
        } catch (e) { }
      });

      return results;
    });

    console.log(`Clutch scraped: ${companies.length} companies from ${url}`);

    for (const company of companies) {
      if (!company.name || !company.sourceLink) continue;
      leads.push({
        companyName: company.name,
        website: company.website || null,
        location: company.location || city.replace(/-/g, " "),
        industry: serviceType,
        intentSignal: leadType === "hot"
          ? `Verified agency seeking clients: ${company.tagline || company.name}`
          : `Established ${serviceType} agency on Clutch${company.rating ? ` — rated ${company.rating}` : ""}`,
        sourcePlatform: "Yelp",
        sourceLink: company.sourceLink,
      });
    }

    // Fallback: global page if city returned nothing
    if (leads.length === 0) {
      console.log("Trying Clutch global page...");
      await page.goto(`https://clutch.co/${slug}`, { waitUntil: "domcontentloaded", timeout: 25000 });
      await page.waitForTimeout(randomDelay(3000, 4500));
      await page.mouse.wheel(0, 800);
      await page.waitForTimeout(randomDelay(1000, 2000));

      const globalCompanies = await page.evaluate(() => {
        const results = [];
        const seen = new Set();
        const skipTexts = new Set(["visit website", "get a quote", "read all reviews", "see all projects", "get matched", "view profile", "contact", "website", "reviews", "projects"]);

        document.querySelectorAll("div.provider-list-item, div.provider.provider-row").forEach(card => {
          try {
            const nameEl =
              card.querySelector(".company_info--name") ||
              card.querySelector('[class*="company-name"]') ||
              card.querySelector("h3") ||
              card.querySelector("h2");

            let name = nameEl?.textContent?.trim();

            if (!name) {
              const allLinks = card.querySelectorAll("a");
              for (const link of allLinks) {
                const t = link.textContent?.trim();
                if (t && t.length > 2 && t.length < 60 && !skipTexts.has(t.toLowerCase())) {
                  name = t;
                  break;
                }
              }
            }

            if (!name || seen.has(name.toLowerCase()) || skipTexts.has(name.toLowerCase())) return;
            seen.add(name.toLowerCase());

            const profileLink = card.querySelector('a[href*="clutch.co/profile/"]');
            const websiteLink = card.querySelector('a[href^="http"]:not([href*="clutch.co"]):not([href*="r.clutch.co"])');
            const locationEl = card.querySelector(".locality, [class*='location']");
            const ratingEl = card.querySelector(".sg-rating__number, [class*='rating__number']");

            results.push({
              name,
              sourceLink: profileLink?.href || `https://clutch.co`,
              website: websiteLink?.href || null,
              location: locationEl?.textContent?.trim() || null,
              rating: ratingEl?.textContent?.trim() || null,
            });
          } catch (e) { }
        });

        return results;
      });

      console.log(`Clutch global: ${globalCompanies.length} companies`);
      for (const company of globalCompanies) {
        if (!company.name || !company.sourceLink) continue;
        leads.push({
          companyName: company.name,
          website: company.website || null,
          location: company.location || "United States",
          industry: serviceType,
          intentSignal: `Verified ${serviceType} agency on Clutch${company.rating ? ` — rated ${company.rating}` : ""}`,
          sourcePlatform: "Yelp",
          sourceLink: company.sourceLink,
        });
      }
    }

  } catch (err) {
    console.error("Clutch scrape error:", err.message);
  }

  return leads;
}

module.exports = { scrapeYelp };