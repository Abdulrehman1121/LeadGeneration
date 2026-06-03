# backend/scratch/test_bing.py
import asyncio
from playwright.async_api import async_playwright
import urllib.parse

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        # Use a real user agent
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        
        # Bypass webdriver detection
        await page.add_init_script("() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); }")
        
        query = 'site:linkedin.com/posts "looking for" "web developer"'
        url = f"https://www.bing.com/search?q={urllib.parse.quote(query)}"
        print(f"Opening url: {url}")
        
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=15000)
            title = await page.title()
            print(f"Page Title: {title}")
            
            # Print any results
            results = await page.evaluate("""() => {
                const divs = document.querySelectorAll('li.b_algo');
                const list = [];
                divs.forEach(d => {
                    const a = d.querySelector('h2 a');
                    const snippetEl = d.querySelector('p, .b_caption, .b_snippet');
                    if (a) {
                        list.push({
                            title: a.innerText,
                            url: a.href,
                            snippet: snippetEl ? snippetEl.innerText : ""
                        });
                    }
                });
                return list;
            }""")
            print(f"Results Count: {len(results)}")
            for i, r in enumerate(results[:3], 1):
                print(f"{i}. TITLE: {r['title']}\n   URL: {r['url']}\n   SNIPPET: {r['snippet']}\n")
        except Exception as e:
            print(f"Failed: {e}")
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
