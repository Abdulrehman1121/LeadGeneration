# backend/scratch/test_lite.py
import asyncio
from playwright.async_api import async_playwright
import urllib.parse

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        
        query = 'site:linkedin.com/posts "looking for" "web developer"'
        url = f"https://lite.duckduckgo.com/lite/?q={urllib.parse.quote(query)}"
        print(f"Opening url: {url}")
        
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=15000)
            title = await page.title()
            print(f"Page Title: {title}")
            
            html = await page.evaluate("() => document.body.innerHTML")
            print(f"Page content:\n{html}")
        except Exception as e:
            print(f"Failed: {e}")
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
