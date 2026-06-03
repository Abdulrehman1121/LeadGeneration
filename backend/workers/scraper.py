# workers/scraper.py
# Main scraping orchestrator
# Coordinates all platform scrapers, verification, scoring

import asyncio
import os
import re
import random
import urllib.parse
import json
import uuid
from datetime import datetime
from playwright.async_api import async_playwright

# Core libs
from lib.emailVerifier import verifyEmail
from lib.phoneVerifier import verifyPhone
from lib.leadScorer import scoreAndClassify
from lib.contactExtractor import extractContacts
from lib.leadQualityFilter import validateLeadQuality
from lib.serviceIndustries import getMergedServiceConfig, filterAndTagLead

# Platform scrapers
from scrapers.reddit import scrapeReddit
from scrapers.googleMaps import scrapeGoogleMaps
from scrapers.productHunt import scrapeProductHunt
from scrapers.indeed import scrapeIndeed
from scrapers.crunchbase import scrapeCrunchbase
from scrapers.yelp import scrapeYelp
from scrapers.universalSocial import scrapeUniversalSocial
from scrapers.linkedin import scrapeLinkedIn

SCRAPERS = {
    "reddit": scrapeReddit,
    "google-maps": scrapeGoogleMaps,
    "product-hunt": scrapeProductHunt,
    "indeed": scrapeIndeed,
    "remoteok": scrapeIndeed,
    "wellfound": scrapeIndeed,
    "crunchbase": scrapeCrunchbase,
    "yelp": scrapeYelp,
    "clutch": scrapeYelp,
    "linkedin": scrapeLinkedIn,
    "twitter": scrapeUniversalSocial,
    "x": scrapeUniversalSocial,
    "facebook": scrapeUniversalSocial,
    "instagram": scrapeUniversalSocial,
    "youtube": scrapeUniversalSocial,
    "tiktok": scrapeUniversalSocial,
    "quora": scrapeUniversalSocial,
    "discord": scrapeUniversalSocial,
    "indiehackers": scrapeUniversalSocial,
    "behance": scrapeUniversalSocial,
    "dribbble": scrapeUniversalSocial,
}

PLATFORM_CONFIG = {
    # HOT LEAD PLATFORMS (Social/intent platforms)
    "linkedin":      {"type": "hot",  "allowed": ["hot"]},
    "twitter":       {"type": "hot",  "allowed": ["hot"]},
    "x":             {"type": "hot",  "allowed": ["hot"]},
    "reddit":        {"type": "hot",  "allowed": ["hot"]},
    "product-hunt":  {"type": "hot",  "allowed": ["hot"]},
    "indiehackers":  {"type": "hot",  "allowed": ["hot"]},
    "facebook":      {"type": "hot",  "allowed": ["hot"]},
    "instagram":     {"type": "hot",  "allowed": ["hot"]},
    "youtube":       {"type": "hot",  "allowed": ["hot"]},
    "tiktok":        {"type": "hot",  "allowed": ["hot"]},
    "quora":         {"type": "hot",  "allowed": ["hot"]},
    "discord":       {"type": "hot",  "allowed": ["hot"]},
    "wellfound":     {"type": "hot",  "allowed": ["hot"]},
    "crunchbase":    {"type": "hot",  "allowed": ["hot"]},
    "behance":       {"type": "hot",  "allowed": ["hot"]},
    "dribbble":      {"type": "hot",  "allowed": ["hot"]},

    # WARM LEAD PLATFORMS
    "indeed":        {"type": "warm", "allowed": ["hot", "warm"]},
    "glassdoor":     {"type": "warm", "allowed": ["warm"]},
    "remoteok":      {"type": "warm", "allowed": ["warm"]},

    # COLD LEAD PLATFORMS
    "google-maps":   {"type": "cold", "allowed": ["cold"]},
    "yelp":          {"type": "cold", "allowed": ["cold"]},
    "clutch":        {"type": "cold", "allowed": ["cold"]},
}

def validatePlatformsForCampaign(selected_platforms, campaign_type):
    errors = []
    allowed = []

    for platform in selected_platforms:
        config = PLATFORM_CONFIG.get(platform.lower())
        if not config:
            errors.append(f"Unknown platform: {platform}")
            continue

        if campaign_type not in config["allowed"]:
            errors.append(
                f"Platform \"{platform}\" is not allowed for {campaign_type} campaigns. "
                f"It is a {config['type'].upper()} platform only."
            )
            continue

        allowed.append(platform)

    return allowed, errors

def processScrapingJob(job_data, db):
    # Since we are running in a background thread, we must run the async loop
    # using asyncio.run() or running in the existing loop.
    # In python, running async Playwright in a thread requires a dedicated loop.
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        return loop.run_until_complete(asyncProcessScrapingJob(job_data, db))
    finally:
        loop.close()

async def asyncProcessScrapingJob(job_data, db):
    jobId = job_data["jobId"]
    leadType = job_data.get("leadType", "hot")
    serviceType = job_data.get("serviceType", "website-dev")
    services = job_data.get("services") or [serviceType]
    platforms = job_data.get("platforms", [])
    targetCount = job_data.get("targetCount", 25)
    niche = job_data.get("niche", "")
    location = job_data.get("location", "")

    totalSaved = 0

    services_selected = services if isinstance(services, list) else [serviceType]
    
    try:
        mergedConfig = getMergedServiceConfig(services_selected)
    except Exception as mergeErr:
        print(f"getMergedServiceConfig error: {mergeErr}")
        mergedConfig = getMergedServiceConfig([services_selected[0]] if services_selected else ["website-dev"])

    is_hot = (leadType == "hot")
    PER_PLATFORM_QUOTA = 10

    # Start Playwright
    playwright_ctx = await async_playwright().start()
    browser = await playwright_ctx.chromium.launch(
        headless=False if os.getenv("HEADFUL") else True
    )

    try:
        services_str = " + ".join(services_selected)

        # Validate platforms before running anything
        allowed_platforms, validation_errors = validatePlatformsForCampaign(platforms, leadType)
        if validation_errors:
            print(f"[Job {jobId}] Platform validation errors:")
            for err in validation_errors:
                print(f"  ✗ {err}")

        enabled_platforms = [p for p in allowed_platforms if p in SCRAPERS]

        if not enabled_platforms:
            await logJob(db, jobId, f"❌ Failed: No compatible platforms selected for campaign type {leadType}")
            db.query("UPDATE jobs SET status = 'failed' WHERE id = %s", (jobId,))
            return {"leadsFound": 0}

        await logJob(db, jobId, f"🚀 Campaign Engine v3.0 started | Services: {services_str} | Type: {leadType} | 10 per platform")
        db.query("UPDATE jobs SET status = 'running' WHERE id = %s", (jobId,))

        for platform in enabled_platforms:
            await asyncio.sleep(random.uniform(1.0, 3.0))

            platform_saved = 0
            platform_discarded = 0
            discard_reasons = []

            def track_reason(reason):
                if reason and reason not in discard_reasons:
                    discard_reasons.append(reason)

            try:
                await logJob(db, jobId, f"🔍 Scraping {platform} (Target: 10 verified leads)")
                context = await browser.new_context(
                    user_agent=random_user_agent(),
                    viewport={"width": 1280, "height": 800},
                    proxy={"server": os.getenv("PROXY_URL")} if os.getenv("PROXY_URL") else None
                )
                page = await context.new_page()

                # Bypass webdriver detection
                await page.add_init_script("() => { Object.defineProperty(navigator, 'webdriver', { get: () => false }); }")

                raw_leads = []
                await logJob(db, jobId, f"🔍 Scraping {platform} (Target: {PER_PLATFORM_QUOTA} verified leads)")

                # Retry scraping up to 3 times
                for attempt in range(3):
                    try:
                        scraper_fn = SCRAPERS[platform]
                        raw_leads = await scraper_fn(page, {
                            "platform": platform,
                            "serviceType": services_selected[0],
                            "services": services_selected,
                            "mergedIndustries": mergedConfig["industries"],
                            "leadType": leadType,
                            "niche": niche,
                            "location": location
                        })
                        if raw_leads:
                            break
                    except Exception as scrape_err:
                        print(f"Scraper {platform} attempt {attempt+1} failed: {scrape_err}")
                    await asyncio.sleep(2.0)

                await logJob(db, jobId, f"📦 {platform}: found {len(raw_leads) if raw_leads else 0} raw candidates")
                await context.close()

                if not raw_leads:
                    track_reason("no verified contacts found")
                    platform_display = platform.replace("-", " ").title()
                    await logJob(db, jobId, f"📊 [{platform_display}] verified=0 discarded=0 | reasons: no verified contacts found")
                    continue

                for raw in raw_leads:
                    if platform_saved >= PER_PLATFORM_QUOTA:
                        break

                    comp_name = raw.get("companyName")
                    source_link = raw.get("sourceLink")

                    if not comp_name or not source_link:
                        platform_discarded += 1
                        track_reason("missing company/link")
                        continue

                    # 1. Service-Based Industry Filter
                    industry_match = filterAndTagLead(raw.get("industry"), mergedConfig)
                    
                    # Direct check for service tags matched directly in scrapers
                    if not industry_match and leadType == "hot" and raw.get("industry") and raw.get("industry") in services_selected:
                        industry_match = {"matched": True, "serviceTags": [raw["industry"]]}
                    
                    if not industry_match and niche and leadType == "cold":
                        industry_match = {"matched": True, "serviceTags": services_selected}

                    if not industry_match:
                        platform_discarded += 1
                        track_reason("industry mismatch")
                        await logJob(db, jobId, f"⚠ Discarded [{comp_name}]: industry [{raw.get('industry')}] outside selected services.")
                        continue

                    company_name = comp_name.strip()
                    fake_patterns = ["example company", "company example", "test company", "sample business", "placeholder", "lorem ipsum"]
                    if any(fp in company_name.lower() for fp in fake_patterns):
                        platform_discarded += 1
                        track_reason("fake company")
                        continue

                    enriched = dict(raw)

                    # 2. Website Discovery (if website missing and not stealth)
                    if not enriched.get("website") and enriched.get("companyName") and enriched["companyName"] != "Stealth Startup":
                        try:
                            print(f"[DISCOVERY] Starting for {enriched['companyName']}")
                            discovery_ctx = await browser.new_context(user_agent=random_user_agent())
                            discovery_page = await discovery_ctx.new_page()
                            discovered_website = None
                            search_query = f"{enriched['companyName']} official website"

                            # STAGE 1: Guess Domain
                            clean_name = re.sub(r"[^a-z0-9]", "", enriched["companyName"].lower())
                            guessed_domain = f"{clean_name}.com"
                            print(f"[DISCOVERY] Trying guessed domain: {guessed_domain}")
                            try:
                                guess_page = await discovery_ctx.new_page()
                                await guess_page.goto(f"https://{guessed_domain}", wait_until="domcontentloaded", timeout=8000)
                                if clean_name in guess_page.url:
                                    discovered_website = f"https://{guessed_domain}"
                                    print(f"[DISCOVERY] Guess succeeded: {discovered_website}")
                                await guess_page.close()
                            except Exception:
                                pass

                            # STAGE 2: DuckDuckGo
                            if not discovered_website:
                                print(f"[DISCOVERY] Searching DuckDuckGo for: {search_query}")
                                try:
                                    await discovery_page.goto(
                                        f"https://duckduckgo.com/html/?q={urllib.parse.quote(search_query)}",
                                        wait_until="domcontentloaded",
                                        timeout=15000
                                    )
                                    await asyncio.sleep(1.0)
                                    discovered_website = await discovery_page.evaluate("""() => {
                                        const links = Array.from(document.querySelectorAll('a.result__a'));
                                        for (const a of links) {
                                            const url = a.href;
                                            if (url && url.startsWith('http') && !url.includes('duckduckgo.com')) return url;
                                        }
                                        return null;
                                    }""")
                                except Exception:
                                    pass

                            # STAGE 3: Google
                            if not discovered_website:
                                print(f"[DISCOVERY] Searching Google (Last Resort) for: {search_query}")
                                try:
                                    await discovery_page.goto(
                                        f"https://www.google.com/search?q={urllib.parse.quote(search_query)}",
                                        wait_until="domcontentloaded",
                                        timeout=15000
                                    )
                                    await asyncio.sleep(2.0)
                                    # Accept all button
                                    try:
                                        btn = await discovery_page.query_selector('button:has-text("Accept all"), button:has-text("I agree"), #L2AGLb')
                                        if btn:
                                            await btn.click()
                                            await asyncio.sleep(1.0)
                                    except Exception:
                                        pass

                                    discovered_website = await discovery_page.evaluate("""() => {
                                        const links = Array.from(document.querySelectorAll('a'));
                                        for (const a of links) {
                                            const url = a.href;
                                            if (url && url.startsWith('http') && !url.includes('google.com') && !url.includes('linkedin.com')) return url;
                                        }
                                        return null;
                                    }""")
                                except Exception:
                                    pass

                            if discovered_website:
                                enriched["website"] = discovered_website
                                await logJob(db, jobId, f"🔍 Discovered website for [{enriched['companyName']}]: {discovered_website}")
                                print(f"[DISCOVERY] Found: {discovered_website}")
                            
                            await discovery_ctx.close()
                        except Exception as disc_err:
                            print(f"[DISCOVERY] CRITICAL FAILURE for {enriched['companyName']}: {disc_err}")

                    # 3. Contact Discovery (extract email/phone from discovered/provided website)
                    if not enriched.get("contactEmail") or not enriched.get("contactPhone"):
                        if enriched.get("website"):
                            try:
                                contact_ctx = await browser.new_context(user_agent=random_user_agent())
                                contact_page = await contact_ctx.new_page()
                                contacts = await extractContacts(contact_page, enriched["website"])
                                for k, v in contacts.items():
                                    if v:
                                        enriched[k] = v
                                await contact_ctx.close()
                            except Exception:
                                pass

                    # 4. Internet Deep Search (LinkedIn Enrichment)
                    if platform == "linkedin" and not enriched.get("contactEmail") and not enriched.get("contactPhone") and enriched.get("contactPerson") and enriched["contactPerson"] != "Business Owner":
                        try:
                            deep_ctx = await browser.new_context(user_agent=random_user_agent())
                            deep_page = await deep_ctx.new_page()

                            queries = [
                                f'"{enriched["contactPerson"]}" {enriched["companyName"]} contact email',
                                f'"{enriched["contactPerson"]}" {enriched["companyName"]} phone number',
                                f'"{enriched["companyName"]}" contact details email'
                            ]

                            for q in queries:
                                if enriched.get("contactEmail") and enriched.get("contactPhone"):
                                    break

                                try:
                                    await deep_page.goto(
                                        f"https://duckduckgo.com/html/?q={urllib.parse.quote(q)}",
                                        wait_until="domcontentloaded",
                                        timeout=10000
                                    )
                                    body_text = await deep_page.evaluate("() => document.body.innerText")
                                    
                                    # Extract email
                                    if not enriched.get("contactEmail"):
                                        emails = re.findall(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}", body_text)
                                        if emails:
                                            valid = next((e for e in emails if "example" not in e and "test" not in e and not e.endswith(".png")), None)
                                            if valid:
                                                enriched["contactEmail"] = valid.lower()

                                    # Extract phone
                                    if not enriched.get("contactPhone"):
                                        phones = re.findall(r"(?:\+?[\d][\d\s\-().]{7,}[\d])", body_text)
                                        if phones:
                                            valid = next((p for p in phones if len(re.sub(r"\D", "", p)) >= 10), None)
                                            if valid:
                                                enriched["contactPhone"] = valid
                                except Exception:
                                    pass
                                await asyncio.sleep(1.0)
                            await deep_ctx.close()
                        except Exception as deep_err:
                            print(f"[Deep Search] Failed: {deep_err}")

                    if not enriched.get("contactPerson"):
                        enriched["contactPerson"] = "Business Owner"

                    # DB integrity: at least email or phone required
                    has_email = bool(enriched.get("contactEmail") and "@" in enriched["contactEmail"])
                    has_phone = bool(enriched.get("contactPhone") and len(enriched["contactPhone"]) >= 7)

                    if not has_email and not has_phone:
                        platform_discarded += 1
                        track_reason("missing contact")
                        await logJob(db, jobId, f"⚠ Discarded [{enriched['companyName']}]: missing mandatory Email or Phone.")
                        continue

                    # Validation
                    quality_check = validateLeadQuality(enriched, leadType)
                    if quality_check["reject"]:
                        platform_discarded += 1
                        track_reason(quality_check["reason"])
                        await logJob(db, jobId, f"⚠ Discarded [{enriched['companyName']}]: {quality_check['reason']}.")
                        continue

                    if enriched.get("contactEmail"):
                        email_result = verifyEmail(enriched["contactEmail"])
                        if not email_result["valid"]:
                            platform_discarded += 1
                            track_reason("invalid email")
                            await logJob(db, jobId, f"✗ Discarded [{enriched['companyName']}]: email verification failed ({email_result['reason']})")
                            continue
                        enriched["emailVerified"] = True
                    else:
                        enriched["emailVerified"] = False

                    if enriched.get("contactPhone"):
                        phone_result = verifyPhone(enriched["contactPhone"])
                        if not phone_result["valid"]:
                            platform_discarded += 1
                            track_reason("invalid phone")
                            await logJob(db, jobId, f"✗ Discarded [{enriched['companyName']}]: phone validation failed")
                            continue
                        enriched["contactPhone"] = phone_result.get("format") or enriched["contactPhone"]
                        enriched["phoneVerified"] = True
                    else:
                        enriched["phoneVerified"] = False

                    # Score and classify
                    score_res = scoreAndClassify(enriched, services_selected[0])
                    enriched["score"] = score_res["score"]
                    enriched["temperature"] = score_res["temperature"]
                    enriched["intentSignal"] = score_res["intentSignal"]
                    enriched["serviceTags"] = industry_match["serviceTags"]

                    # Hard Gate: at least one verified contact method required
                    if not enriched["emailVerified"] and not enriched["phoneVerified"]:
                        platform_discarded += 1
                        track_reason("no verified contact")
                        await logJob(db, jobId, f"⚠ Discarded [{enriched['companyName']}]: hard gate failed (no verified email or phone).")
                        continue

                    # Strict enforcement for "*Only Hots with mandatory details"
                    if leadType == "hot":
                        if enriched["temperature"] != "Hot":
                            platform_discarded += 1
                            track_reason("not hot lead")
                            await logJob(db, jobId, f"⚠ Discarded [{enriched['companyName']}]: lead score too low for Hot campaign ({enriched['score']}).")
                            continue

                        # Check mandatory details
                        # Mandatory details are: company_name, source_link, contact_person (valid name, not default "Business Owner"), and verified email/phone
                        if not enriched.get("contactPerson") or enriched["contactPerson"] == "Business Owner":
                            platform_discarded += 1
                            track_reason("missing contact person name")
                            await logJob(db, jobId, f"⚠ Discarded [{enriched['companyName']}]: missing valid contact person name for Hot campaign.")
                            continue

                    # Save to Database
                    try:
                        lead_id = str(uuid.uuid4())
                        res = db.query(
                            """INSERT IGNORE INTO leads (
                                id, company_name, contact_person, contact_email, contact_phone,
                                website, linkedin, location, industry, service_tags,
                                score, temperature, intent_signal,
                                source_platform, source_link,
                                email_verified, phone_verified, job_id
                            ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                            (
                                lead_id, enriched["companyName"], enriched["contactPerson"], enriched.get("contactEmail"),
                                enriched.get("contactPhone"), enriched.get("website"), enriched.get("linkedIn"),
                                enriched.get("location"), enriched.get("industry"), json.dumps(enriched["serviceTags"]),
                                enriched["score"], enriched["temperature"], enriched["intentSignal"],
                                platform, enriched["sourceLink"],
                                enriched["emailVerified"], enriched["phoneVerified"], jobId
                            )
                        )
                        if res.rowCount > 0:
                            totalSaved += 1
                            platform_saved += 1
                            db.query("UPDATE jobs SET leads_found = %s WHERE id = %s", (totalSaved, jobId))
                            await logJob(
                                db, 
                                jobId, 
                                f"🔥 VERIFIED [{enriched['companyName']}] | Temperature: {enriched['temperature']} | Tags: {', '.join(enriched['serviceTags']) if enriched['serviceTags'] else '—'}"
                            )
                    except Exception as insert_err:
                        print(f"Lead insert failed: {insert_err}")

                    await asyncio.sleep(random.uniform(0.5, 1.5))

                platform_display = platform.replace("-", " ").title()
                await logJob(
                    db, 
                    jobId, 
                    f"📊 [{platform_display}] verified={platform_saved} discarded={platform_discarded} | reasons: {', '.join(discard_reasons) if discard_reasons else 'none'}"
                )
            except Exception as plat_err:
                await logJob(db, jobId, f"✗ Error on {platform}: {plat_err}")

        await logJob(db, jobId, f"✅ Campaign Engine v3.0 complete. TOTAL: {totalSaved} verified leads.")
        db.query("UPDATE jobs SET status = 'done', finished_at = NOW(), leads_found = %s WHERE id = %s", (totalSaved, jobId))

        return {
            "campaign_type": "Hot Leads" if leadType == "hot" else "Cold Leads",
            "services_selected": services_selected,
            "leadsFound": totalSaved
        }

    finally:
        await browser.close()
        await playwright_ctx.stop()

async def logJob(db, jobId, message):
    timestamp = datetime.now().strftime("%H:%M:%S")
    line = f"[{timestamp}] {message}"
    print(f"JOB {str(jobId)[:8]}: {line}")
    try:
        db.query(
            "UPDATE jobs SET log = JSON_ARRAY_APPEND(IFNULL(log, JSON_ARRAY()), '$', %s) WHERE id = %s",
            (line, jobId)
        )
    except Exception as e:
        print(f"logJob DB error: {e}")

def random_user_agent():
    agents = [
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:117.0) Gecko/20100101 Firefox/117.0",
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36",
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/605.1.15",
    ]
    return random.choice(agents)
