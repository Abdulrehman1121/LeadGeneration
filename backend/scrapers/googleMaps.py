# scrapers/googleMaps.py
import random
import re
from playwright.async_api import Page

SERVICE_QUERIES = {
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
}

async def scrapeGoogleMaps(page: Page, options):
    serviceType = options.get("serviceType", "website-dev")
    mergedIndustries = options.get("mergedIndustries", [])
    leadType = options.get("leadType", "cold")
    niche = options.get("niche", "")
    location = options.get("location", "")
    
    leads = []
    searchQueries = []
    
    if leadType == "cold" and location:
        industries = [niche.strip()] if niche and niche.strip() != "" else (mergedIndustries or ["business"])
        for ind in industries:
            searchQueries.append(f"{ind} in {location}")
    else:
        queries = SERVICE_QUERIES.get(serviceType, ["small businesses"])
        searchQueries.append(random.choice(queries))

    try:
        for query in searchQueries[:5]:
            print(f"[Google Maps Scraper] Searching Maps for: {query}")
            searchUrl = f"https://www.google.com/maps/search/{re.sub(r' ', '+', query)}"
            
            try:
                await page.goto(searchUrl, wait_until="domcontentloaded", timeout=45000)
                
                # Consent dialog check
                try:
                    consentBtn = await page.query_selector('form[action*="consent"] button')
                    if consentBtn:
                        await consentBtn.click()
                except Exception:
                    pass

                await page.wait_for_timeout(3000)

                # Scroll role=feed list
                await page.evaluate("""async () => {
                    const feed = document.querySelector('[role="feed"]');
                    if (feed) {
                        for (let i = 0; i < 5; i++) {
                            feed.scrollTop += 5000;
                            await new Promise(r => setTimeout(r, 1000));
                        }
                    }
                }""")

                itemSelector = 'a.hfpxzc'
                businesses = await page.evaluate("""(sel) => {
                    const els = Array.from(document.querySelectorAll(sel));
                    return els.map(el => {
                        const link = el.href;
                        const parent = el.closest('div[role="article"]') || el.parentElement;
                        
                        const name = parent?.querySelector('.qBF1Pd')?.textContent?.trim() || 
                                     el.getAttribute('aria-label') || 
                                     "Business";

                        const ariaLabel = parent?.getAttribute('aria-label') || "";
                        const reviewMatch = ariaLabel.match(/([\\d,]+)\\s+reviews/i) || 
                                           (parent?.querySelector('.Uy7Zud [aria-label*="reviews"]')?.textContent?.match(/([\\d,]+)/));
                        const reviewCount = reviewMatch ? reviewMatch[1].replace(/,/g, '') : "0";
                        
                        return { name, link, reviewCount };
                    }).filter(b => b.link && b.link.includes('/maps/place/'));
                }""", itemSelector)

                limit = min(len(businesses), 12)
                seen = set()
                
                for i in range(limit):
                    biz = businesses[i]
                    if biz["link"] in seen:
                        continue
                    seen.add(biz["link"])

                    try:
                        await page.goto(biz["link"], wait_until="domcontentloaded", timeout=20000)
                        await page.wait_for_timeout(1500)

                        details = await page.evaluate("""() => {
                            const phoneBtn = document.querySelector('button[data-tooltip*="phone"], button[data-item-id*="phone"], [aria-label*="Phone"], [href^="tel:"]');
                            const aria = phoneBtn?.getAttribute('aria-label') || "";
                            let phone = null;
                            
                            if (aria && !aria.match(/\\d{4}-\\d{2}-\\d{2}/)) {
                                const match = aria.match(/Phone:?\\s*([\\+\\d\\s\\-.\\(\\)]+)/i);
                                if (match) phone = match[1].trim();
                            }
                            
                            if (!phone) {
                                const text = phoneBtn?.textContent?.trim() || "";
                                if (text && text.match(/^[\\d\\s+\\-.\\(\\)] {7,20}$/)) {
                                    phone = text;
                                }
                            }
                            
                            const detailReviewBtn = document.querySelector('button[aria-label*="reviews"], span[aria-label*="reviews"]');
                            const detailReviewMatch = detailReviewBtn?.getAttribute('aria-label')?.match(/([\\d,]+)\\s+reviews/i);
                            const detailReviewCount = detailReviewMatch ? detailReviewMatch[1].replace(/,/g, '') : null;

                            const websiteEl = document.querySelector('a[data-tooltip*="website"], a[data-item-id*="authority"], [aria-label*="Website"]');
                            const website = websiteEl?.href;
                            const address = document.querySelector('button[data-tooltip*="address"], button[data-item-id*="address"], [aria-label*="Address"]')?.textContent?.trim();
                            const category = document.querySelector('button[jsaction*="category"], [data-item-id="address"] + div button')?.textContent?.trim();
                            const isOpen = !document.body.innerText.includes("Permanently closed") && !document.body.innerText.includes("Temporarily closed");

                            return { phone, website, address, category: category || "Business", isOpen, detailReviewCount };
                        }""")

                        if not details["isOpen"]:
                            continue

                        detail_review_count = details.get("detailReviewCount")
                        reviewCount = int(detail_review_count if detail_review_count else (biz.get("reviewCount") or "0"))

                        # Phone cleanup
                        raw_phone = details["phone"]
                        cleanPhone = None
                        if raw_phone:
                            # digits only check
                            digits_only = re.sub(r"[^\d+]", "", raw_phone).strip()
                            if len(digits_only) >= 7 and len(digits_only) <= 16:
                                cleanPhone = re.sub(r"[^\d+()\-\s]", "", raw_phone).strip()

                        website = details["website"]
                        if website and "google.com" in website:
                            website = None

                        signals = []
                        if not website:
                            signals.append("no website listed")
                        if reviewCount < 5:
                            signals.append("low review count")

                        leads.append({
                            "companyName": biz["name"],
                            "contactPhone": cleanPhone,
                            "website": website,
                            "location": details["address"] or location,
                            "industry": details["category"] or query.split(" in ")[0],
                            "intentSignal": ", ".join(signals) if signals else f"Local business in {location}",
                            "sourcePlatform": "Google Maps",
                            "sourceLink": biz["link"],
                            "coldSignals": signals
                        })

                    except Exception as biz_err:
                        print(f"[Google Maps Scraper] Failed to enrich {biz.get('name', 'Business')}: {biz_err}")
            except Exception as q_err:
                print(f"[Google Maps Scraper] Query {query} failed: {q_err}")
    except Exception as e:
        print(f"[Google Maps Scraper] Global error: {e}")

    return leads
