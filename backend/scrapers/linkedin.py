# scrapers/linkedin.py
# Specialized LinkedIn scraper for High-Intent Hot Leads
# Objective: Find posts requesting software services from decision makers.

import re
import urllib.parse
from playwright.async_api import Page

BUYER_PATTERNS = [
    "looking for", "need someone", "can anyone recommend", "searching for", 
    "hiring", "seeking", "wanted", "needed", "recommend a developer", "recommend an agency",
    "building an app", "budget for our", "request for proposal", "quote for a",
    "developer wanted", "software agency needed"
]

ROLES = [
    "Founder", "CEO", "Co-Founder", "Startup Founder", "Business Owner", 
    "Product Manager", "CTO", "Director"
]

SERVICE_KEYWORDS = {
    "website-dev": ["web developer", "website developer", "frontend developer", "web development agency"],
    "mobile-app": ["mobile app developer", "ios developer", "android developer", "app development agency"],
    "saas-dev": ["SaaS developer", "SaaS development", "software startup builder"],
    "ui-ux": ["UI UX designer", "product designer", "user experience expert"],
    "seo": ["SEO expert", "SEO specialist", "search engine optimization"],
    "digital-marketing": ["digital marketing agency", "ads management", "PPC expert"],
    "ai-automation": ["AI automation", "Zapier expert", "Pabbly specialist", "workflow automation"],
    "chatbot": ["chatbot developer", "AI assistant developer", "OpenAI expert"],
    "erp-crm": ["CRM developer", "ERP developer", "Salesforce expert", "HubSpot specialist"],
    "branding": ["branding agency", "logo designer", "brand identity"],
    "ml": ["machine learning developer", "ML engineer", "AI scientist"],
    "social-media": ["social media marketing manager", "content strategist"]
}

async def scrapeLinkedIn(page: Page, options):
    serviceType = options.get("serviceType", "website-dev")
    leadType = options.get("leadType", "hot")
    leads = []
    
    if leadType != "hot":
        return leads

    attempts = 3
    all_results = []
    keywords = SERVICE_KEYWORDS.get(serviceType, [serviceType])
    time_ranges = ["qdr:w", "qdr:m"]

    for t_range in time_ranges:
        if len(leads) >= 5:
            break

        for i in range(attempts):
            pattern = random_pattern = BUYER_PATTERNS[random_index(len(BUYER_PATTERNS))]
            keyword = keywords[random_index(len(keywords))]
            query = f'site:linkedin.com/posts "{pattern}" "{keyword}"'
            url = f"https://www.google.com/search?q={urllib.parse.quote(query)}&tbs={t_range}"

            print(f"[LinkedIn Scraper] Attempt {i+1} ({t_range}) Searching: {query}")

            try:
                await page.goto(url, wait_until="domcontentloaded", timeout=20000)
                await page.wait_for_timeout(2000)

                # Handle Google Consent
                try:
                    btn = await page.query_selector('button:has-text("Accept all"), button:has-text("I agree"), #L2AGLb')
                    if btn:
                        await btn.click()
                        await page.wait_for_timeout(1000)
                except Exception:
                    pass

                results = await page.evaluate("""(options) => {
                    const links = document.querySelectorAll('div.g, div.tF2Cxc, .yuRUbf, .MjjYud');
                    const items = [];
                
                    links.forEach(link => {
                        const h3 = link.querySelector('h3');
                        const title = (h3?.innerText || "").replace(/ - LinkedIn$/, "").replace(/ \\| LinkedIn$/, "");
                        const a = link.querySelector('a');
                        const postUrl = a?.href;
                        
                        const snippetEl = link.querySelector('.VwiC3b, .st, .IsZ6hd, .MUwY0b, .yAoZ4y');
                        const snippet = snippetEl?.innerText || "";
                      
                        if (title && postUrl && (postUrl.includes('/posts/') || postUrl.includes('/activity-'))) {
                            let name = "Unknown";
                            let position = "Decision Maker";
                            let company = "Local Business";

                            if (title.includes(' - ')) {
                                const parts = title.split(' - ');
                                name = parts[0].trim();
                                const subString = parts.slice(1).join(' - ');
                                if (subString) {
                                    const subParts = subString.split(/[|:]/);
                                    position = subParts[0].trim();
                                    if (subParts[1]) company = subParts[1].trim();
                                }
                            } else if (title.includes(' | ')) {
                                const parts = title.split(' | ');
                                name = parts[0].trim();
                                position = parts[1]?.trim() || position;
                            } else {
                                name = title.trim();
                            }

                            const lowerTitle = title.toLowerCase();
                            const lowerSnippet = snippet.toLowerCase();

                            const roleMatch = options.allowedRoles.some(role => 
                                lowerTitle.includes(role.toLowerCase()) || 
                                lowerSnippet.includes(role.toLowerCase())
                            );

                            const intentMatch = options.intentPatterns.some(p => lowerSnippet.includes(p.toLowerCase()));

                            if (roleMatch || intentMatch) {
                                items.push({
                                    contactPerson: name === "Unknown" ? title.split(' | ')[0] : name,
                                    position: position,
                                    companyName: company,
                                    sourceLink: postUrl,
                                    sourcePlatform: 'linkedin',
                                    intentSignal: snippet || title,
                                    serviceNeeded: '',
                                    location: 'Remote / Global'
                                });
                            }
                        }
                    });
                    return items;
                }""", {"allowedRoles": ROLES, "intentPatterns": BUYER_PATTERNS})

                # Fallback to DuckDuckGo HTML if Google returned 0 results
                if not results:
                    print(f"[LinkedIn Scraper] Google returned 0 results. Trying DuckDuckGo HTML...")
                    ddg_url = f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(query)}"
                    await page.goto(ddg_url, wait_until="domcontentloaded", timeout=15000)
                    results = await page.evaluate("""(options) => {
                        const items = [];
                        const resultsDivs = document.querySelectorAll('.result, .web-result');
                        resultsDivs.forEach(div => {
                            const a = div.querySelector('a.result__a');
                            const snippetEl = div.querySelector('.result__snippet');
                            if (a && a.href) {
                                const title = a.innerText || "";
                                const postUrl = a.href;
                                const snippet = snippetEl ? snippetEl.innerText : "";
                                
                                if (title && postUrl && (postUrl.includes('/posts/') || postUrl.includes('/activity-'))) {
                                    let name = "Unknown";
                                    let position = "Decision Maker";
                                    let company = "Local Business";

                                    if (title.includes(' - ')) {
                                        const parts = title.split(' - ');
                                        name = parts[0].trim();
                                        const subString = parts.slice(1).join(' - ');
                                        if (subString) {
                                            const subParts = subString.split(/[|:]/);
                                            position = subParts[0].trim();
                                            if (subParts[1]) company = subParts[1].trim();
                                        }
                                    } else if (title.includes(' | ')) {
                                        const parts = title.split(' | ');
                                        name = parts[0].trim();
                                        position = parts[1]?.trim() || position;
                                    } else {
                                        name = title.trim();
                                    }

                                    const lowerTitle = title.toLowerCase();
                                    const lowerSnippet = snippet.toLowerCase();

                                    const roleMatch = options.allowedRoles.some(role => 
                                        lowerTitle.includes(role.toLowerCase()) || 
                                        lowerSnippet.includes(role.toLowerCase())
                                    );

                                    const intentMatch = options.intentPatterns.some(p => lowerSnippet.includes(p.toLowerCase()));

                                    if (roleMatch || intentMatch) {
                                        items.push({
                                            contactPerson: name === "Unknown" ? title.split(' | ')[0] : name,
                                            position: position,
                                            companyName: company,
                                            sourceLink: postUrl,
                                            sourcePlatform: 'linkedin',
                                            intentSignal: snippet || title,
                                            serviceNeeded: '',
                                            location: 'Remote / Global'
                                        });
                                    }
                                }
                            }
                        });
                        return items;
                    }""", {"allowedRoles": ROLES, "intentPatterns": BUYER_PATTERNS})

                print(f"[LinkedIn Scraper] Found {len(results)} filtered results in this attempt.")

                for res in results:
                    res["industry"] = serviceType
                    res["serviceNeeded"] = keyword
                    contact = res.get("contactPerson")
                    if contact and contact != "Unknown" and len(contact) < 50:
                        res["linkedIn"] = f"https://www.linkedin.com/search/results/all/?keywords={urllib.parse.quote(contact)}"
                    else:
                        res["linkedIn"] = None

                    # Avoid duplicates
                    if not any(r["sourceLink"] == res["sourceLink"] for r in all_results):
                        all_results.append(res)

                if len(all_results) >= 10:
                    break

            except Exception as e:
                print(f"[LinkedIn Scraper] Search failed: {e}")

        if len(all_results) >= 5:
            break

    # Final fallback broad search
    if not all_results:
        print("[LinkedIn Scraper] FINAL FALLBACK Broad Search...")
        fallback_query = f'site:linkedin.com/posts "hiring" "{keywords[0]}"'
        fallback_url = f"https://www.google.com/search?q={urllib.parse.quote(fallback_query)}&tbs=qdr:m"
        try:
            await page.goto(fallback_url, wait_until="domcontentloaded", timeout=20000)
            fallback_results = await page.evaluate("""() => {
                const links = document.querySelectorAll('div.g, .tF2Cxc, .MjjYud');
                const items = [];
                links.forEach(link => {
                    const a = link.querySelector('a');
                    const title = link.querySelector('h3')?.innerText || "";
                    const postUrl = a?.href;
                    if (postUrl && (postUrl.includes('/posts/') || postUrl.includes('/activity-'))) {
                        items.push({
                            contactPerson: title.split(' - ')[0] || "Hiring Manager",
                            position: "Hiring Manager",
                            companyName: "LinkedIn Business",
                            sourceLink: postUrl,
                            sourcePlatform: 'linkedin',
                            intentSignal: title,
                            serviceNeeded: '',
                            location: 'Remote'
                        });
                    }
                });
                return items;
            }""")
            for res in fallback_results:
                res["industry"] = serviceType
                res["serviceNeeded"] = keywords[0]
                res["linkedIn"] = None
                if not any(r["sourceLink"] == res["sourceLink"] for r in all_results):
                    all_results.append(res)
        except Exception as e:
            print(f"[LinkedIn Scraper] Fallback search failed: {e}")

    for res in all_results[:10]:
        leads.append(res)

    print(f"[LinkedIn Scraper] Returning {len(leads)} leads")
    return leads

def random_index(n):
    return int(random_seed() * n)

def random_seed():
    # Deterministic helper to avoid importing random package if we want, but importing it is standard
    import random
    return random.random()
