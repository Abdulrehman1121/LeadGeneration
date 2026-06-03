# scrapers/indeed.py
# Job board APIs for hot leads (companies actively hiring)

import json
import random
import re
from playwright.async_api import Page

JOB_TAGS = {
    "website-dev": "web",
    "mobile-app": "mobile",
    "saas": "saas",
    "saas-dev": "saas",
    "seo": "seo",
    "digital-marketing": "marketing",
    "ai-automation": "ai",
    "chatbot": "chatbot",
    "erp-crm": "salesforce",
    "ui-ux": "design",
    "branding": "design",
    "ml": "machine-learning",
    "machine-learning": "machine-learning",
    "social-media": "marketing",
}

async def scrapeIndeed(page: Page, options):
    serviceType = options.get("serviceType", "website-dev")
    leadType = options.get("leadType", "hot")
    leads = []
    if leadType != "hot":
        return leads

    tag = JOB_TAGS.get(serviceType, "developer")

    async def fetchJSON(url):
        try:
            await page.goto(url, wait_until="domcontentloaded", timeout=20000)
            await page.wait_for_timeout(random.randint(1500, 2000))
            raw = await page.evaluate("""() => {
                const pre = document.querySelector('pre');
                if (pre) return pre.textContent;
                return document.body?.innerText || '';
            }""")
            if not raw:
                return None
            raw_strip = raw.strip()
            if not (raw_strip.startswith("{") or raw_strip.startswith("[")):
                return None
            return json.loads(raw_strip)
        except Exception as e:
            print(f"[Indeed Scraper] Failed to fetch JSON from {url}: {e}")
            return None

    # API 1: RemoteOK
    remote_ok = await fetchJSON(f"https://remoteok.com/api?tag={tag}")
    if isinstance(remote_ok, list) and len(remote_ok) > 1:
        jobs = [j for j in remote_ok if isinstance(j, dict) and j.get("company") and j.get("url")]
        print(f"[Indeed Scraper] RemoteOK: {len(jobs)} jobs")
        seen = set()
        for job in jobs[:20]:
            company = job["company"].replace("&amp;", "&").replace("&#39;", "'").strip()
            if not company or company in seen:
                continue
            seen.add(company)
            
            job_url = job.get("url", "")
            source_link = job_url if job_url.startswith("http") else f"https://remoteok.com{job_url}"
            position = re.sub(r"<[^>]+>", "", job.get("position", ""))
            
            leads.append({
                "companyName": company,
                "website": None,
                "location": job.get("location") or "Remote",
                "industry": serviceType,
                "intentSignal": f"Actively hiring: {position[:100]}",
                "sourcePlatform": "Indeed",
                "sourceLink": source_link,
            })
        if leads:
            return leads

    # API 2: Jobicy
    jobicy = await fetchJSON(f"https://jobicy.com/api/v2/remote-jobs?count=20&tag={tag}")
    if jobicy and isinstance(jobicy, dict) and isinstance(jobicy.get("jobs"), list) and jobicy["jobs"]:
        print(f"[Indeed Scraper] Jobicy: {len(jobicy['jobs'])} jobs")
        seen = set()
        for job in jobicy["jobs"]:
            company = job.get("companyName", "").strip()
            if not company or company in seen or not job.get("url"):
                continue
            seen.add(company)
            leads.append({
                "companyName": company,
                "website": job.get("companyUrl") or None,
                "location": job.get("jobGeo") or "Remote",
                "industry": serviceType,
                "intentSignal": f"Actively hiring: {job.get('jobTitle') or ''}",
                "sourcePlatform": "Indeed",
                "sourceLink": job["url"],
            })
        if leads:
            return leads

    # API 3: Arbeitnow
    arb = await fetchJSON(f"https://www.arbeitnow.com/api/job-board-api?search={re.sub(r'-', ' ', tag)}")
    if arb and isinstance(arb, dict) and isinstance(arb.get("data"), list) and arb["data"]:
        print(f"[Indeed Scraper] Arbeitnow: {len(arb['data'])} jobs")
        seen = set()
        for job in arb["data"][:20]:
            company = job.get("company_name", "").strip()
            if not company or company in seen or not job.get("url"):
                continue
            seen.add(company)
            leads.append({
                "companyName": company,
                "website": None,
                "location": job.get("location") or None,
                "industry": serviceType,
                "intentSignal": f"Actively hiring: {job.get('title') or ''}",
                "sourcePlatform": "Indeed",
                "sourceLink": job["url"],
            })

    # API 4: Remotive
    if not leads:
        remotive = await fetchJSON(f"https://remotive.com/api/remote-jobs?category={re.sub(r' ', '+', tag)}&limit=20")
        if remotive and isinstance(remotive, dict) and isinstance(remotive.get("jobs"), list) and remotive["jobs"]:
            print(f"[Indeed Scraper] Remotive: {len(remotive['jobs'])} jobs")
            seen = set()
            for job in remotive["jobs"]:
                company = job.get("company_name", "").strip()
                if not company or company in seen or not job.get("url"):
                    continue
                seen.add(company)
                leads.append({
                    "companyName": company,
                    "website": None,
                    "location": job.get("candidate_required_location") or "Remote",
                    "industry": serviceType,
                    "intentSignal": f"Actively hiring: {job.get('title') or ''}",
                    "sourcePlatform": "Indeed",
                    "sourceLink": job["url"],
                })

    if not leads:
        print("[Indeed Scraper] All job APIs unreachable or returned empty")
    return leads
