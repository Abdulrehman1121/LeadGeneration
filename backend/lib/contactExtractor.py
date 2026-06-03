# lib/contactExtractor.py
# Real browser-based contact discovery from company websites

import re
import json

CONTACT_PAGES = ["/contact", "/contact-us", "/about", "/about-us", "/team", "/our-team", "/people", "/footer"]

EMAIL_REGEX = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")
# Matches phone numbers like +1 (555) 123-4567, 079 123 45 67, etc.
PHONE_REGEX = re.compile(r"(?:\+?[\d][\d\s\-().]{7,}[\d])")

BLOCKED_EMAIL_PREFIXES = [
    "info", "contact", "admin", "support", "help", "sales",
    "marketing", "hello", "mail", "noreply", "no-reply", "webmaster",
]

async def extractContacts(page, base_url):
    result = {
        "contactEmail": None,
        "contactPhone": None,
        "contactPerson": None,
        "linkedIn": None,
    }

    try:
        url = base_url if base_url.startswith("http") else f"https://{base_url}"

        # 1. Try the homepage
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=15000)
            await page.wait_for_timeout(2000)
        except Exception:
            # Let it fall through, maybe it still loaded partially or we try page.content()
            pass

        html = ""
        try:
            html = await page.content()
        except Exception:
            pass

        emails = extractEmails(html)
        phones = extractPhones(html)
        linkedin = extractLinkedIn(html)

        # 2. Try contact/about pages if homepage didn't have contacts
        if not emails or not phones:
            for path in CONTACT_PAGES:
                try:
                    await page.goto(f"{url.rstrip('/')}{path}", wait_until="domcontentloaded", timeout=10000)
                    await page.wait_for_timeout(1500)
                    page_html = await page.content()
                    emails.extend(extractEmails(page_html))
                    phones.extend(extractPhones(page_html))
                    if not linkedin:
                        linkedin = extractLinkedIn(page_html)
                    if emails and phones:
                        break
                except Exception:
                    continue

        # Deduplicate and filter
        unique_emails = list(set(emails))
        unique_phones = list(set(phones))

        # Prefer personal emails over role-based
        personal_email = None
        for e in unique_emails:
            prefix = e.split("@")[0].lower()
            if prefix not in BLOCKED_EMAIL_PREFIXES:
                personal_email = e
                break
        if not personal_email and unique_emails:
            personal_email = unique_emails[0]

        result["contactEmail"] = personal_email
        result["contactPhone"] = unique_phones[0] if unique_phones else None
        result["linkedIn"] = linkedin

        # Try to extract person name from structured data / team pages
        result["contactPerson"] = await extractPersonName(page)

        # Fallback: derive from personal email (e.g. john.smith@company.com → "John Smith")
        if not result["contactPerson"] and personal_email:
            local = personal_email.split("@")[0]
            if local and local.lower() not in BLOCKED_EMAIL_PREFIXES:
                parts = [p.capitalize() for p in re.split(r"[._-]", local) if p]
                if len(parts) >= 2 and all(len(p) > 1 for p in parts):
                    result["contactPerson"] = " ".join(parts)

    except Exception as e:
        # Website unreachable or timeout
        print(f"[Discovery Engine] Extract contacts failed: {e}")

    return result

def extractEmails(html):
    if not html:
        return []
    found = EMAIL_REGEX.findall(html)
    fake_domains = ["example.com", "example.org", "test.com", "placeholder.com", "domain.com", "email.com"]
    emails = []
    for e in found:
        e_lower = e.lower()
        if "example." in e_lower or "test." in e_lower or e_lower.endswith(".png") or e_lower.endswith(".jpg"):
            continue
        parts = e_lower.split("@")
        if len(parts) != 2:
            continue
        domain = parts[1]
        if "." not in domain:
            continue
        if any(domain == d or domain.endswith("." + d) for d in fake_domains):
            continue
        if "sentry." in domain or "wix." in domain:
            continue
        emails.append(e_lower)
    return emails

def extractPhones(html):
    if not html:
        return []
    # Remove scripts and styles first to avoid extracting phone numbers from CSS/JS code
    cleaned = re.sub(r"<script[^>]*>[\s\S]*?</script>", "", html, flags=re.IGNORECASE)
    cleaned = re.sub(r"<style[^>]*>[\s\S]*?</style>", "", cleaned, flags=re.IGNORECASE)

    found = PHONE_REGEX.findall(cleaned)
    phones = []
    for p in found:
        # Normalize whitespace
        p_clean = " ".join(p.split()).strip()
        digits = re.sub(r"\D", "", p_clean)
        if len(digits) >= 10 and len(digits) <= 15:
            phones.append(p_clean)
    return phones

def extractLinkedIn(html):
    if not html:
        return None
    match = re.search(r"https?://(?:www\.)?linkedin\.com/(?:company|in)/[a-zA-Z0-9_\-]+", html)
    return match.group(0) if match else None

async def extractPersonName(page):
    try:
        # Try schema.org Person markup
        schema_data = await page.evaluate("""() => {
            const scripts = document.querySelectorAll('script[type="application/ld+json"]');
            for (const s of scripts) {
                try {
                    const data = JSON.parse(s.textContent);
                    if (data["@type"] === "Person") return data.name;
                    if (data["@type"] === "Organization" && data.founder) {
                        if (Array.isArray(data.founder)) return data.founder[0].name;
                        return data.founder.name;
                    }
                } catch(e) {}
            }
            return null;
        }""")
        if schema_data:
            return schema_data

        # Try common team page patterns
        names = await page.evaluate("""() => {
            const selectors = [
                ".team-member h3", ".founder h2", ".ceo-name",
                '[class*="founder"]', '[class*="team"] h3', '[class*="member"] h4'
            ];
            for (const sel of selectors) {
                const el = document.querySelector(sel);
                if (el && el.textContent.trim().length > 2) return el.textContent.trim();
            }
            return null;
        }""")
        return names
    except Exception:
        return None
