# scrapers/universalSocial.py
# Uses Google dorking to find "Hot Lead" posts across LinkedIn, Twitter, Facebook, Instagram, YouTube, TikTok, Quora, Discord, Indie Hackers, Behance, Dribbble etc.
# Avoids login walls by using search engine indexing.

import random
import re
from playwright.async_api import Page

BUYER_PATTERNS = [
    "looking for", "need a", "hiring a", "can someone recommend",
    "seeking a", "developer wanted", "help with building",
    "quote for", "anyone know a good", "budget for my",
    "urgently need", "want to build a", "looking to hire",
    "can anyone recommend", "recommend a company", "hire a developer",
    "need help with my website", "looking for an agency"
]

SERVICE_MAP = {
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
}

# Maps platforms to search target sites
PLATFORM_TO_SITE = {
    "linkedin": "linkedin.com/posts",
    "twitter": "twitter.com",
    "x": "twitter.com",
    "facebook": "facebook.com/groups",
    "reddit": "reddit.com",
    "indiehackers": "indiehackers.com",
    "product-hunt": "producthunt.com/discussions",
    "wellfound": "wellfound.com/jobs",
    "instagram": "instagram.com",
    "youtube": "youtube.com",
    "tiktok": "tiktok.com",
    "quora": "quora.com",
    "discord": "discord.com",
    "behance": "behance.net",
    "dribbble": "dribbble.com",
}

async def scrapeUniversalSocial(page: Page, options):
    serviceType = options.get("serviceType", "website-dev")
    leadType = options.get("leadType", "hot")
    platform = options.get("platform", "facebook")
    leads = []
    
    if leadType != "hot":
        return leads

    service_terms = SERVICE_MAP.get(serviceType, serviceType)
    
    # Combine 3 random patterns with OR
    patterns = random.sample(BUYER_PATTERNS, 3)
    pattern_query = f'("{patterns[0]}" OR "{patterns[1]}" OR "{patterns[2]}")'
    
    target_site = PLATFORM_TO_SITE.get(platform.lower())
    if not target_site:
        print(f"[UniversalSocial] No target site mapped for platform: {platform}")
        return leads

    query = f"site:{target_site} {pattern_query} {service_terms}"
    items = await executeSearch(page, query, target_site)

    # Fallback: simpler search if dorking fails
    if not items:
        query = f"site:{target_site} \"hiring\" {service_terms.split(' ')[0]}"
        items = await executeSearch(page, query, target_site)

    print(f"[UniversalSocial] Found {len(items)} items for {target_site}")
    for res in items:
        words = res["companyName"].split()
        if len(words) <= 3:
            res["contactPerson"] = res["companyName"]
            
        leads.append({
            "companyName": res["companyName"],
            "contactPerson": res.get("contactPerson") or "Business Owner",
            "contactEmail": None,
            "contactPhone": None,
            "website": None,
            "location": "Global / Remote",
            "industry": serviceType,
            "intentSignal": res["intentSignal"],
            "sourcePlatform": platform,
            "sourceLink": res["sourceLink"],
        })

    return leads

async def executeSearch(page: Page, query, site):
    # ATTEMPT 1: Google
    google_url = f"https://www.google.com/search?q={re.sub(r' ', '+', query)}"
    print(f"[UniversalSocial] Searching Google: {query}")
    try:
        await page.goto(google_url, wait_until="domcontentloaded", timeout=15000)
        await page.wait_for_timeout(1500)

        # Handle Google Cookie Consent
        try:
            btn = await page.query_selector('button:has-text("Accept all"), button:has-text("I agree"), #L2AGLb')
            if btn:
                await btn.click()
                await page.wait_for_timeout(1000)
        except Exception:
            pass

        platform_name = site.split(".")[0]
        results = await page.evaluate("""(platformName) => {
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
                    items.push({ 
                        companyName, 
                        intentSignal: snippet || title, 
                        sourceLink: url, 
                        sourcePlatform: platformName 
                    });
                }
            });
            return items;
        }""", platform_name)

        if results:
            return results
    except Exception as err:
        print(f"[UniversalSocial] Google Search for {site} failed: {err}")

    # ATTEMPT 2: DuckDuckGo HTML (Fallback)
    import urllib.parse
    ddg_url = f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(query)}"
    print(f"[UniversalSocial] Searching DuckDuckGo HTML (Fallback): {query}")
    try:
        await page.goto(ddg_url, wait_until="domcontentloaded", timeout=15000)
        await page.wait_for_timeout(1000)
        
        platform_name = site.split(".")[0]
        results = await page.evaluate("""(platformName) => {
            const items = [];
            const resultsDivs = document.querySelectorAll('.result, .web-result');
            resultsDivs.forEach(div => {
                const a = div.querySelector('a.result__a');
                const snippetEl = div.querySelector('.result__snippet');
                if (a && a.href) {
                    const title = a.innerText || "";
                    const url = a.href;
                    const snippet = snippetEl ? snippetEl.innerText : "";
                    
                    let companyName = title.split(/[-|:]/)[0].trim();
                    if (companyName.length > 50) companyName = companyName.substring(0, 47) + "...";
                    items.push({ 
                        companyName, 
                        intentSignal: snippet || title, 
                        sourceLink: url, 
                        sourcePlatform: platformName 
                    });
                }
            });
            return items;
        }""", platform_name)
        return results
    except Exception as err:
        print(f"[UniversalSocial] DuckDuckGo HTML Search for {site} failed: {err}")
        return []
