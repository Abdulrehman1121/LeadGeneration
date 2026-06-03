# backend/scratch/test_twitter_queries.py
import asyncio
from playwright.async_api import async_playwright
import urllib.parse

async def run_query(query):
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        )
        page = await context.new_page()
        url = f"https://www.bing.com/search?q={urllib.parse.quote(query)}"
        print(f"\nSearching Bing for: {query}")
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=15000)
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
            for i, r in enumerate(results[:5], 1):
                print(f"  {i}. {r['title']}\n     URL: {r['url']}\n     SNIPPET: {r['snippet']}")
        except Exception as e:
            print(f"  Failed: {e}")
        await browser.close()

async def main():
    queries = [
        'twitter.com "looking for" "web developer"',
        'x.com "looking for" "web developer"',
        'twitter.com status "looking for" "web developer"',
        'x.com status "looking for" "web developer"',
    ]
    for q in queries:
        await run_query(q)

if __name__ == "__main__":
    asyncio.run(main())
