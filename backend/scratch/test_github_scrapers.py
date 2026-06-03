# backend/scratch/test_github_scrapers.py
import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        
        from scrapers.crunchbase import scrapeCrunchbase
        print("Scraping Crunchbase...")
        leads = await scrapeCrunchbase(page, {"serviceType": "website-dev"})
        print(f"Crunchbase leads count: {len(leads)}")
        for l in leads[:3]:
            print(f"Name: {l['companyName']}, Link: {l['sourceLink']}, Site: {l.get('website')}")
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
