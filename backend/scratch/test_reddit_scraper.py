# backend/scratch/test_reddit_scraper.py
import sys
if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        
        from scrapers.reddit import scrapeReddit
        print("Scraping Reddit...")
        leads = await scrapeReddit(page, {"serviceType": "website-dev"})
        print(f"Reddit leads count: {len(leads)}")
        for l in leads[:5]:
            print(f"Company: {l['companyName']}, Person: {l['contactPerson']}, Link: {l['sourceLink']}")
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
