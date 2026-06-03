# backend/scratch/test_internet.py
import asyncio
from playwright.async_api import async_playwright

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()
        
        query = 'site:linkedin.com/posts "looking for" "web developer"'
        import urllib.parse
        url = f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(query)}"
        print(f"Opening url: {url}")
        
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=15000)
            title = await page.title()
            print(f"Page Title: {title}")
            
            # Print any results
            results = await page.evaluate("""() => {
                const divs = document.querySelectorAll('.result, .web-result');
                const list = [];
                divs.forEach(d => {
                    const a = d.querySelector('a.result__a');
                    if (a) {
                        list.append(a.innerText + " -> " + a.href);
                    }
                });
                return {
                    count: divs.length,
                    html: document.body.innerHTML.substring(0, 1000)
                };
            }""")
            print(f"Results Count: {results['count']}")
            print(f"Page content preview:\n{results['html']}")
        except Exception as e:
            print(f"Failed: {e}")
            
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
