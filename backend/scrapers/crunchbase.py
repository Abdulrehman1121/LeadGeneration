# scrapers/crunchbase.py
# Uses GitHub REST API — fetches org list then enriches with profile data

import json
import random
import re
from playwright.async_api import Page

SEARCH_TERMS = {
    "website-dev": "web development agency",
    "mobile-app": "mobile app development",
    "saas": "saas platform",
    "saas-dev": "saas platform",
    "ui-ux": "ui ux design",
    "seo": "seo agency",
    "digital-marketing": "digital marketing",
    "ai-automation": "ai automation",
    "chatbot": "chatbot",
    "erp-crm": "crm software",
    "branding": "branding agency",
    "machine-learning": "machine learning",
    "social-media": "social media marketing",
}

async def scrapeCrunchbase(page: Page, options):
    serviceType = options.get("serviceType", "website-dev")
    leads = []
    term = SEARCH_TERMS.get(serviceType, "software company")

    try:
        # Step 1: Search GitHub orgs via API
        searchUrl = f"https://api.github.com/search/users?q={re.sub(r' ', '+', term)}+type:org&sort=followers&order=desc&per_page=20"
        
        await page.goto(searchUrl, wait_until="domcontentloaded", timeout=20000)
        await page.wait_for_timeout(random.randint(1500, 2500))

        searchData = await page.evaluate("""() => {
            try {
                const pre = document.querySelector('pre');
                if (pre) return JSON.parse(pre.textContent);
                return JSON.parse(document.body?.innerText || '');
            } catch (e) { return null; }
        }""")

        if not searchData or not isinstance(searchData, dict):
            print("[Crunchbase Scraper] GitHub API: invalid response structure")
            return leads

        orgs = searchData.get("items", [])
        if not orgs:
            print("[Crunchbase Scraper] GitHub API: no orgs found (rate limit or no results)")
            return leads

        print(f"[Crunchbase Scraper] GitHub API orgs: {len(orgs)}")

        # Step 2: Enrich each org one by one
        for org in orgs[:15]:
            try:
                login = org.get("login")
                if not login:
                    continue
                profileUrl = f"https://api.github.com/users/{login}"
                await page.goto(profileUrl, wait_until="domcontentloaded", timeout=15000)
                await page.wait_for_timeout(random.randint(500, 1000))

                profile = await page.evaluate("""() => {
                    try {
                        const pre = document.querySelector('pre');
                        if (pre) return JSON.parse(pre.textContent);
                        return JSON.parse(document.body?.innerText || '');
                    } catch (e) { return null; }
                }""")

                if not profile or not isinstance(profile, dict) or profile.get("message") == "Not Found":
                    continue

                companyName = profile.get("name") or profile.get("login")
                if not companyName:
                    continue

                # Capitalize if all lowercase
                if companyName == companyName.lower():
                    companyName = re.sub(r"[-_]", " ", companyName).title().strip()

                website = profile.get("blog")
                if website:
                    website = website.strip()
                    if not website.startswith("http"):
                        website = "https://" + website
                    if "." not in website or len(website) < 8:
                        website = None

                bio = profile.get("bio")
                github_company = profile.get("company")
                
                intentSignal = bio or (f"Works with {github_company}" if github_company else None) or \
                               f"Tech organization on GitHub — {profile.get('public_repos', 0)} public repos"

                leads.append({
                    "companyName": companyName,
                    "website": website,
                    "location": profile.get("location") or None,
                    "industry": serviceType,
                    "intentSignal": intentSignal[:200] if intentSignal else "Discovered organization",
                    "sourcePlatform": "Crunchbase",
                    "sourceLink": f"https://github.com/{login}",
                })
            except Exception as org_err:
                print(f"[Crunchbase Scraper] Failed to enrich org: {org_err}")
                continue

        print(f"[Crunchbase Scraper] Crunchbase (GitHub) final leads: {len(leads)}")

    except Exception as e:
        print(f"[Crunchbase Scraper] GitHub API error: {e}")

    return leads
