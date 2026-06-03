# scrapers/productHunt.py
# Product Hunt Discussions via Google Search Dorking
import re
from playwright.async_api import Page

async def scrapeProductHunt(page: Page, options):
    serviceType = options.get("serviceType", "website-dev")
    leadType = options.get("leadType", "hot")
    leads = []
    if leadType != "hot":
        return leads

    query = f'"looking for" {serviceType}'
    searchUrl = f"https://www.google.com/search?q=site:producthunt.com/discussions+{re.sub(r' ', '+', query)}"

    try:
        await page.goto(searchUrl, wait_until="domcontentloaded", timeout=20000)
        await page.wait_for_timeout(2000)

        # Handle Google Cookie Consent
        try:
            consentSelectors = ['button:has-text("Accept all")', 'button:has-text("I agree")', '#L2AGLb']
            for sel in consentSelectors:
                btn = await page.query_selector(sel)
                if btn:
                    await btn.click()
                    await page.wait_for_timeout(1000)
                    break
        except Exception:
            pass

        results = await page.evaluate("""() => {
            const items = [];
            const links = document.querySelectorAll('div.g, div.tF2Cxc, .yuRUbf');
            links.forEach(link => {
                const h3 = link.querySelector('h3');
                const title = h3?.innerText;
                const a = link.querySelector('a');
                const url = a?.href;
                const snippet = link.querySelector('.VwiC3b, .st, .IsZ6hd')?.innerText;
                
                if (title && url && url.includes('producthunt.com')) {
                    const parts = title.split(/[:|-]/);
                    const company = parts[0].trim();
                    items.push({
                        companyName: company,
                        intentSignal: snippet || title,
                        sourceLink: url,
                        sourcePlatform: 'product-hunt'
                    });
                }
            });
            return items;
        }""")

        for res in results:
            leads.append({
                "companyName": res["companyName"],
                "intentSignal": res["intentSignal"],
                "sourceLink": res["sourceLink"],
                "sourcePlatform": "product-hunt",
                "industry": serviceType,
                "location": "Remote/Global"
            })
    except Exception as e:
        print(f"[Product Hunt Scraper] Discussions failed: {e}")

    return leads
