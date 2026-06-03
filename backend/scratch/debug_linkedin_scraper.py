# backend/scratch/debug_linkedin_scraper.py
import asyncio
from playwright.async_api import async_playwright
import urllib.parse

async def main():
    async with async_playwright() as p:
        # Launch headful or headless to see what's happening
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        
        query = 'site:linkedin.com/posts "looking for" "web developer"'
        google_url = f"https://www.google.com/search?q={urllib.parse.quote(query)}"
        print(f"Navigating to Google Search: {google_url}")
        
        try:
            await page.goto(google_url, wait_until="domcontentloaded", timeout=20000)
            await page.wait_for_timeout(3000)
            
            # Save screenshot
            screenshot_path = "google_search.png"
            await page.screenshot(path=screenshot_path)
            print(f"Google Search screenshot saved to {screenshot_path}")
            
            title = await page.title()
            print(f"Google Page Title: {title}")
            
            # Check for Captcha / Bot detection
            content = await page.content()
            if "captcha" in content.lower() or "not a robot" in content.lower() or "detected" in content.lower():
                print("⚠️ Google detected us as a bot / CAPTCHA triggered!")
            else:
                print("No obvious CAPTCHA on Google.")
                
            # Now let's check DuckDuckGo HTML
            ddg_url = f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(query)}"
            print(f"\nNavigating to DDG HTML: {ddg_url}")
            await page.goto(ddg_url, wait_until="domcontentloaded", timeout=20000)
            await page.wait_for_timeout(3000)
            
            # Save screenshot
            ddg_screenshot = "ddg_search.png"
            await page.screenshot(path=ddg_screenshot)
            print(f"DDG Search screenshot saved to {ddg_screenshot}")
            
            ddg_title = await page.title()
            print(f"DDG Page Title: {ddg_title}")
            
            ddg_content = await page.content()
            if "anomaly" in ddg_content.lower() or "blocked" in ddg_content.lower() or "captcha" in ddg_content.lower():
                print("⚠️ DDG HTML detected us as a bot / anomaly page triggered!")
            else:
                print("No obvious CAPTCHA on DDG HTML.")
                
        except Exception as e:
            print(f"Error during debugging: {e}")
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
