# scrapers/reddit.py
# Scrapes r/smallbusiness, r/Entrepreneur for real business owners needing services

import re
import json
import random
from playwright.async_api import Page

SERVICE_SUBREDDITS = {
    "website-dev": ["r/smallbusiness", "r/Entrepreneur", "r/web_design"],
    "mobile-app": ["r/smallbusiness", "r/startups", "r/Entrepreneur"],
    "saas": ["r/SaaS", "r/startups", "r/Entrepreneur"],
    "saas-dev": ["r/SaaS", "r/startups"],
    "ui-ux": ["r/smallbusiness", "r/Entrepreneur", "r/web_design"],
    "seo": ["r/SEO", "r/smallbusiness", "r/digital_marketing"],
    "digital-marketing": ["r/smallbusiness", "r/digital_marketing", "r/Entrepreneur"],
    "ai-automation": ["r/smallbusiness", "r/Entrepreneur", "r/automation"],
    "chatbot": ["r/smallbusiness", "r/Entrepreneur"],
    "erp-crm": ["r/smallbusiness", "r/Entrepreneur"],
    "branding": ["r/smallbusiness", "r/Entrepreneur"],
    "machine-learning": ["r/MachineLearning", "r/datascience"],
    "social-media": ["r/smallbusiness", "r/digital_marketing"],
}

BUYER_KEYWORDS = [
    "looking for web developer", "need seo expert", "hiring mobile app developer",
    "recommend a marketing agency", "looking for ui/ux designer",
    "help building a saas product", "ai automation solutions", "need chatbot developer",
    "looking for", "need a", "need an", "need help with", "looking to hire",
    "want to build", "anyone recommend", "how much does it cost",
    "cost to build", "who can build", "seeking a", "want to create",
    "need someone to", "quote for", "any good agency", "trying to find",
]

SKIP_KEYWORDS = [
    "for hire", "[for hire]", "i can ", "i do ", "my services",
    "available for work", "i offer", "i build", "i create", "i design",
    "i develop", "hire me", "my portfolio", "check out my",
    "data annotation", "data labeling", "ugc creator", "bookkeeper",
    "virtual assistant", "phone job", "cash app", "venmo", "paypal",
    "side hustle", "make money", "earn money", "sales rep",
    "commission based", "showoff saturday", "show off",
    "[for hire]", "available now",
]

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")
URL_REGEX = re.compile(r"https?://(?!(?:reddit|discord|imgur|i\.redd|v\.redd|youtube|youtu\.be)\.)[a-zA-Z0-9\-]+\.[a-zA-Z]{2,}[^\s<>'\"`()\\[\]]*(?<!\))")
BAD_EMAILS = {"reddit@reddit.com", "noreply@reddit.com"}

JUNK_PATTERNS = [
    re.compile(r"^(website|web|app|saas|tool|platform|software|service|product|company)$", re.IGNORECASE),
    re.compile(r"^(i have verified|i am building|im building|we are building)", re.IGNORECASE),
    re.compile(r"^(linkedin|google|facebook|instagram|twitter|tiktok)\s", re.IGNORECASE),
    re.compile(r"^(the |a |an |my |our )", re.IGNORECASE),
    re.compile(r"\s(outreach|scraper|automation|bot)$", re.IGNORECASE),
    re.compile(r"^[a-z]+ [a-z]+$"), # two lowercase words = Reddit username
    re.compile(r"^\d"), # starts with number
    re.compile(r"^.{1,2}$"), # too short
    re.compile(r"^.{61,}$"), # too long
]

def isJunk(name):
    if not name:
        return True
    name_strip = name.strip()
    return any(p.search(name_strip) for p in JUNK_PATTERNS)

def extractContactInfo(post):
    text = f"{post.get('title', '')}\n{post.get('selftext', '')}"
    
    # 1. Extract Person Name
    contactPerson = None
    nameMatch = re.search(r"(?:hi|hello|hey|my name is|i'm|i am)\s+([A-Z][a-z]{1,15}(?:\s+[A-Z][a-z]{1,15})?)", text, re.IGNORECASE)
    if nameMatch and not isJunk(nameMatch.group(1)):
        contactPerson = nameMatch.group(1)

    # 2. Extract Company Name
    companyName = None
    q = re.search(r"[\"''`]([A-Z][a-zA-Z0-9\s&.,'\-]{2,40})[\"''`]", text)
    if q and not isJunk(q.group(1)):
        companyName = q.group(1).strip()
        
    if not companyName:
        c = re.search(r"(?:called|named)\s+([A-Z][a-zA-Z0-9\s&.\-]{2,35})(?:[.,\n]|\s+and|\s+we|$)", text, re.IGNORECASE | re.MULTILINE)
        if c and not isJunk(c.group(1)):
            companyName = c.group(1).strip()
            
    if not companyName:
        b = re.search(r"my\s+(?:company|business|startup|agency|brand|shop|firm)\s+(?:is\s+called\s+|is\s+named\s+|is\s+)?([A-Z][a-zA-Z0-9\s&.\-]{2,35})(?:[.,\n]|$)", text, re.IGNORECASE | re.MULTILINE)
        if b and not isJunk(b.group(1)):
            companyName = b.group(1).strip()

    # Domain name -> company name
    if not companyName:
        urlMatch = re.search(r"https?://(?:www\.)?([a-zA-Z0-9][a-zA-Z0-9\-]{2,})\.[a-zA-Z]{2,}", text)
        if urlMatch:
            companyName = urlMatch.group(1).replace("-", " ").replace("_", " ").title()

    return {"companyName": companyName or "Stealth Startup", "contactPerson": contactPerson}

async def scrapeReddit(page: Page, options):
    serviceType = options.get("serviceType", "website-dev")
    leadType = options.get("leadType", "hot")
    leads = []
    subreddits = SERVICE_SUBREDDITS.get(serviceType, ["r/smallbusiness", "r/Entrepreneur"])

    for subreddit in subreddits[:3]:
        if len(leads) >= 15:
            break
        try:
            url = f"https://www.reddit.com/{subreddit}/new.json?limit=100"
            await page.goto(url, wait_until="domcontentloaded", timeout=20000)
            await page.wait_for_timeout(2000)

            content = await page.content()
            body_text = await page.evaluate("() => document.body.innerText")
            
            # Find and parse JSON
            jsonData = None
            pre_match = re.search(r"<pre[^>]*>([\s\S]*?)</pre>", content)
            
            try:
                if pre_match:
                    jsonData = json.loads(pre_match.group(1))
                else:
                    jsonData = json.loads(body_text)
            except Exception:
                # Try finding braces
                first_brace = body_text.find('{')
                last_brace = body_text.rfind('}')
                if first_brace != -1 and last_brace != -1:
                    try:
                        jsonData = json.loads(body_text[first_brace:last_brace + 1])
                    except Exception:
                        continue
                else:
                    continue

            if not jsonData or "data" not in jsonData or "children" not in jsonData["data"]:
                continue

            for post_item in jsonData["data"]["children"]:
                if len(leads) >= 15:
                    break
                
                post = post_item.get("data", {})
                title = post.get("title", "")
                selftext = post.get("selftext", "")
                full_lower = f"{title} {selftext}".lower()

                # Must have buyer intent
                if not any(kw in full_lower for kw in BUYER_KEYWORDS):
                    continue
                # Skip spam
                if any(kw in full_lower for kw in SKIP_KEYWORDS):
                    continue
                # Skip invalid authors
                author = post.get("author", "")
                if not author or author == "[deleted]" or author == "AutoModerator":
                    continue
                # Skip very short titles
                if len(title) < 20:
                    continue

                contact_info = extractContactInfo(post)
                companyName = contact_info["companyName"]
                contactPerson = contact_info["contactPerson"]
                
                if not companyName and not contactPerson:
                    continue

                # Email extraction
                emails_found = EMAIL_REGEX.findall(selftext)
                emails = [e for e in emails_found if e.lower() not in BAD_EMAILS]

                # Website extraction
                raw_urls = URL_REGEX.findall(selftext)
                website = None
                for u in raw_urls:
                    clean = re.sub(r"[)\].,]+$", "", u).strip()
                    if clean.startswith("http") and len(clean) > 10:
                        website = clean
                        break
                
                post_url = post.get("url", "")
                if not website and post_url.startswith("http") and "reddit.com" not in post_url:
                    website = post_url

                leads.append({
                    "companyName": companyName,
                    "contactPerson": contactPerson,
                    "contactEmail": emails[0] if emails else None,
                    "contactPhone": None,
                    "website": website,
                    "location": None,
                    "industry": serviceType,
                    "intentSignal": title[:200],
                    "sourcePlatform": "reddit",
                    "sourceLink": f"https://reddit.com{post.get('permalink', '')}",
                })
        except Exception as e:
            print(f"[Reddit Scraper] Error scraping {subreddit}: {e}")

    return leads
