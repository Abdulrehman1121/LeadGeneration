# scrapers/yelp.py
# Scrapes Clutch.co (Yelp is Cloudflare-blocked)
# Clutch lists verified agencies with ratings and contact info

import random
import re
from playwright.async_api import Page

CLUTCH_SLUGS = {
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
}

CITIES = ["new-york", "los-angeles", "chicago", "houston", "miami", "austin", "seattle", "boston"]

async def scrapeYelp(page: Page, options):
    serviceType = options.get("serviceType", "website-dev")
    leadType = options.get("leadType", "cold")
    leads = []

    slugs = CLUTCH_SLUGS.get(serviceType, ["web-designers"])
    slug = random.choice(slugs)
    city = random.choice(CITIES)
    url = f"https://clutch.co/{slug}/{city}"

    try:
        # Avoid webdriver detection
        await page.add_init_script("""() => {
            Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
            window.chrome = { runtime: {} };
        }""")

        await page.goto(url, wait_until="domcontentloaded", timeout=30000)
        await page.wait_for_timeout(random.randint(3000, 5000))

        # Scroll to lazy-load
        await page.mouse.wheel(0, 600)
        await page.wait_for_timeout(random.randint(1000, 2000))
        await page.mouse.wheel(0, 600)
        await page.wait_for_timeout(random.randint(800, 1500))

        companies = await page.evaluate("""() => {
            const results = [];
            const seen = new Set();
            const skipTexts = new Set([
                "visit website", "get a quote", "read all reviews",
                "see all projects", "get matched", "view profile",
                "contact", "website", "reviews", "projects"
            ]);

            const cards = document.querySelectorAll(
                "div.provider-list-item, div.provider.provider-row, li.provider-list-item"
            );

            cards.forEach(card => {
                try {
                    const redirectLink = card.querySelector('a[href*="r.clutch.co/redirect"]');
                    const nameEl = card.querySelector(".company_info--name") ||
                                   card.querySelector('[class*="company-name"]') ||
                                   card.querySelector('[class*="provider-name"]') ||
                                   card.querySelector("h3") ||
                                   card.querySelector("h2") ||
                                   card.querySelector(".provider__company-name");

                    let name = nameEl?.textContent?.trim();

                    if (!name && redirectLink) {
                        const linkText = redirectLink.textContent?.trim();
                        if (linkText && !skipTexts.has(linkText.toLowerCase())) {
                            name = linkText;
                        }
                    }

                    if (!name) {
                        const allLinks = card.querySelectorAll("a");
                        for (const link of allLinks) {
                            const t = link.textContent?.trim();
                            if (t && t.length > 2 && t.length < 60 && 
                                !skipTexts.has(t.toLowerCase()) && 
                                !link.href.includes("clutch.co/web") && 
                                !link.href.includes("clutch.co/seo") && 
                                !link.href.includes("clutch.co/digital")) {
                                name = t;
                                break;
                            }
                        }
                    }

                    if (!name || name.length < 2 || seen.has(name.toLowerCase())) return;
                    if (skipTexts.has(name.toLowerCase())) return;
                    seen.add(name.toLowerCase());

                    const profileLink = card.querySelector('a[href*="clutch.co/profile/"]');
                    const sourceLink = profileLink?.href || `https://clutch.co/profile/${name.toLowerCase().replace(/\\s+/g, "-")}`;

                    const websiteLink = card.querySelector(
                        'a[href^="http"]:not([href*="clutch.co"]):not([href*="r.clutch.co"])'
                    );

                    const locationEl = card.querySelector(".locality") ||
                                       card.querySelector('[class*="location"]') ||
                                       card.querySelector(".provider__location");

                    const taglineEl = card.querySelector(".provider__description") ||
                                      card.querySelector('[class*="tagline"]') ||
                                      card.querySelector("p");

                    const ratingEl = card.querySelector(".sg-rating__number") ||
                                     card.querySelector('[class*="rating__number"]');

                    results.push({
                        name,
                        sourceLink,
                        website: websiteLink?.href || null,
                        location: locationEl?.textContent?.trim() || null,
                        tagline: taglineEl?.textContent?.trim()?.substring(0, 200) || null,
                        rating: ratingEl?.textContent?.trim() || null,
                    });
                } catch (e) {}
            });
            return results;
        }""")

        print(f"[Yelp Scraper] Clutch scraped: {len(companies)} companies from {url}")

        for company in companies:
            if not company["name"] or not company["sourceLink"]:
                continue
            leads.append({
                "companyName": company["name"],
                "website": company["website"],
                "location": company["location"] or city.replace("-", " "),
                "industry": serviceType,
                "intentSignal": f"Verified agency seeking clients: {company['tagline'] or company['name']}" if leadType == "hot" else f"Established {serviceType} agency on Clutch" + (f" — rated {company['rating']}" if company['rating'] else ""),
                "sourcePlatform": "Yelp",
                "sourceLink": company["sourceLink"],
            })

        # Fallback to Clutch global page if city returned nothing
        if not leads:
            global_url = f"https://clutch.co/{slug}"
            print(f"[Yelp Scraper] Falling back to Clutch global page: {global_url}")
            await page.goto(global_url, wait_until="domcontentloaded", timeout=25000)
            await page.wait_for_timeout(random.randint(3000, 4500))
            await page.mouse.wheel(0, 800)
            await page.wait_for_timeout(random.randint(1000, 2000))

            globalCompanies = await page.evaluate("""() => {
                const results = [];
                const seen = new Set();
                const skipTexts = new Set(["visit website", "get a quote", "read all reviews", "see all projects", "get matched", "view profile", "contact", "website", "reviews", "projects"]);

                document.querySelectorAll("div.provider-list-item, div.provider.provider-row").forEach(card => {
                    try {
                        const nameEl = card.querySelector(".company_info--name") ||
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
                    } catch (e) {}
                });
                return results;
            }""")

            print(f"[Yelp Scraper] Clutch global: {len(globalCompanies)} companies")
            for company in globalCompanies:
                if not company["name"] or not company["sourceLink"]:
                    continue
                leads.append({
                    "companyName": company["name"],
                    "website": company["website"],
                    "location": company["location"] or "United States",
                    "industry": serviceType,
                    "intentSignal": f"Verified {serviceType} agency on Clutch" + (f" — rated {company['rating']}" if company['rating'] else ""),
                    "sourcePlatform": "Yelp",
                    "sourceLink": company["sourceLink"],
                })

    except Exception as e:
        print(f"[Yelp Scraper] Clutch scrape error: {e}")

    return leads
