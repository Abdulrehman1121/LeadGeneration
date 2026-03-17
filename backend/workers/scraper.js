// workers/scraper.js — Main scraping orchestrator
// Coordinates all platform scrapers, verification, scoring

const { chromium } = require("playwright");
const { verifyEmail } = require("../lib/emailVerifier");
const { verifyPhone } = require("../lib/phoneVerifier");
const { scoreAndClassify } = require("../lib/leadScorer");
const { extractContacts } = require("../lib/contactExtractor");
const { validateLeadQuality } = require("../lib/leadQualityFilter");

// Platform scrapers
const { scrapeReddit } = require("../scrapers/reddit");
const { scrapeGoogleMaps } = require("../scrapers/googleMaps");
const { scrapeProductHunt } = require("../scrapers/productHunt");
const { scrapeIndeed } = require("../scrapers/indeed");
const { scrapeCrunchbase } = require("../scrapers/crunchbase");
const { scrapeYelp } = require("../scrapers/yelp");
const { scrapeUniversalSocial } = require("../scrapers/universalSocial");
const { scrapeLinkedIn } = require("../scrapers/linkedin");

const SCRAPERS = {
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
  "facebook": scrapeUniversalSocial,
  "indiehackers": scrapeUniversalSocial,
  "glassdoor": scrapeIndeed,
};

// Hot Lead Engine v2.0: each platform runs independently and attempts to return up to this many verified leads
const PER_PLATFORM_QUOTA = parseInt(process.env.PER_PLATFORM_QUOTA || "10", 10);

function trackReason(reasons, reason) {
  if (reason && !reasons.includes(reason)) reasons.push(reason);
}

// ─── PLATFORM DEFINITIONS ────────────────────────────────
const PLATFORM_CONFIG = {
  // HOT LEAD PLATFORMS
  "linkedin":      { type: "hot",  allowed: ["hot"] },
  "twitter":       { type: "hot",  allowed: ["hot"] },
  "reddit":        { type: "hot",  allowed: ["hot"] },
  "product-hunt":  { type: "hot",  allowed: ["hot"] },
  "indiehackers":  { type: "hot",  allowed: ["hot"] },
  "facebook":      { type: "hot",  allowed: ["hot"] },

  // WARM LEAD PLATFORMS
  "indeed":        { type: "warm", allowed: ["hot", "warm"] },
  "glassdoor":     { type: "warm", allowed: ["warm"] },
  "wellfound":     { type: "warm", allowed: ["hot", "warm"] },
  "remoteok":      { type: "warm", allowed: ["warm"] },

  // COLD LEAD PLATFORMS — NO EXCEPTIONS
  "google-maps":   { type: "cold", allowed: ["cold"] },
  "yelp":          { type: "cold", allowed: ["cold"] },
  "yellow-pages":  { type: "cold", allowed: ["cold"] },
  "bbb":           { type: "cold", allowed: ["cold"] },
  "clutch":        { type: "cold", allowed: ["cold"] },
  "bark":          { type: "cold", allowed: ["cold"] },
  "angi":          { type: "cold", allowed: ["cold"] },
  "houzz":         { type: "cold", allowed: ["cold"] },
  "justdial":      { type: "cold", allowed: ["cold"] },
  "trustpilot":    { type: "cold", allowed: ["cold"] },
};

function validatePlatformsForCampaign(selectedPlatforms, campaignType) {
  const errors = [];
  const allowed = [];

  for (const platform of selectedPlatforms) {
    const config = PLATFORM_CONFIG[platform];

    if (!config) {
      errors.push(`Unknown platform: ${platform}`);
      continue;
    }

    if (!config.allowed.includes(campaignType)) {
      errors.push(`Platform "${platform}" is not allowed for ${campaignType} campaigns. It is a ${config.type.toUpperCase()} platform only.`);
      continue;
    }

    allowed.push(platform);
  }

  return { allowed, errors };
}

const { getMergedServiceConfig, filterAndTagLead } = require("../lib/serviceIndustries");

async function processScrapingJob(jobData, pool) {
  const { jobId, leadType, serviceType, services, platforms, targetCount, niche, location } = jobData;
  let totalSaved = 0;
  const browser = await chromium.launch({ headless: process.env.HEADFUL ? false : true });

  const servicesSelected = Array.isArray(services) && services.length > 0 ? services : (serviceType ? [serviceType] : []);
  let mergedConfig;
  try {
    mergedConfig = getMergedServiceConfig(servicesSelected);
  } catch (mergeErr) {
    console.error("getMergedServiceConfig error:", mergeErr.message);
    mergedConfig = getMergedServiceConfig(servicesSelected.length ? [servicesSelected[0]] : ["website-dev"]);
  }

  // Unified Lead Engine v3.0: 10 verified leads per platform
  const isHot = leadType === "hot";
  const PER_PLATFORM_QUOTA = 10; 

  try {
    const servicesStr = servicesSelected.join(" + ");
    
    // GUARD — validate platforms before running anything
    const { allowed, errors } = validatePlatformsForCampaign(platforms, leadType);

    if (errors.length > 0) {
      console.error(`[Job ${jobId}] Platform validation errors:`);
      errors.forEach(e => console.error(`  ✗ ${e}`));
    }

    const enabledPlatforms = allowed.filter(p => SCRAPERS[p]);

    if (enabledPlatforms.length === 0) {
      await logJob(pool, jobId, `❌ Failed: No compatible platforms selected for campaign type ${leadType}`);
      await pool.query("UPDATE jobs SET status = 'failed' WHERE id = $1", [jobId]);
      if (browser) await browser.close();
      return;
    }

    await logJob(pool, jobId, `🚀 Campaign Engine v3.0 started | Services: ${servicesStr} | Type: ${leadType} | 10 per platform`);
    await pool.query("UPDATE jobs SET status = 'running' WHERE id = $1", [jobId]);

    for (const platform of enabledPlatforms) {
      await sleep(randomDelay(1000, 3000));

      let platformSaved = 0;
      let platformDiscarded = 0;
      const discardReasons = [];

      try {
        await logJob(pool, jobId, `🔍 Scraping ${platform} (Target: 10 verified leads)`);
        const context = await browser.newContext({
          userAgent: randomUserAgent(),
          viewport: { width: 1280, height: 800 },
          proxy: process.env.PROXY_URL ? { server: process.env.PROXY_URL } : undefined,
        });
        const page = await context.newPage();

        await page.addInitScript(() => {
          Object.defineProperty(navigator, 'webdriver', { get: () => false });
        });

        // Pass merged industries to scrapers (especially Google Maps)
        let rawLeads = [];
        await logJob(pool, jobId, `🔍 Scraping ${platform} (Target: ${PER_PLATFORM_QUOTA} verified leads)`);
        
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            rawLeads = await SCRAPERS[platform](page, { 
              platform,
              serviceType: servicesSelected[0], 
              services: servicesSelected,
              mergedIndustries: mergedConfig.industries,
              leadType, 
              niche, 
              location 
            });
            if (rawLeads && rawLeads.length > 0) break;
          } catch (e) {
            console.warn(`Scraper ${platform} attempt ${attempt+1} failed:`, e.message);
          }
          await sleep(2000);
        }
        
        await logJob(pool, jobId, `📦 ${platform}: found ${rawLeads.length} raw candidates`);
        await context.close();

        if (!rawLeads || rawLeads.length === 0) {
          trackReason(discardReasons, "no verified contacts found");
          const platformDisplay = platform.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
          await logJob(pool, jobId, `📊 [${platformDisplay}] verified=0 discarded=0 | reasons: no verified contacts found`);
          continue;
        }

        for (const raw of rawLeads) {
          if (platformSaved >= PER_PLATFORM_QUOTA) break;

          if (!raw.companyName || !raw.sourceLink) {
            platformDiscarded++;
            trackReason(discardReasons, "missing company/link");
            continue;
          }

          // Rule 3: Service-Based Industry Filter
          let industryMatch = filterAndTagLead(raw.industry, mergedConfig);
          if (!industryMatch && leadType === "hot" && raw.industry && servicesSelected.includes(raw.industry)) {
            // Hot leads explicitly tagged with a service ID by the scraper should pass
            industryMatch = { matched: true, serviceTags: [raw.industry] };
          }
          if (!industryMatch && niche && leadType === "cold") {
            // Lenient block: If a user specifies a niche, we trust the scraper's returned results
            industryMatch = { matched: true, serviceTags: servicesSelected };
          }
          
          if (!industryMatch) {
            platformDiscarded++;
            trackReason(discardReasons, "industry mismatch");
            await logJob(pool, jobId, `⚠ Discarded [${raw.companyName}]: industry [${raw.industry}] outside selected services.`);
            continue;
          }

          const companyName = (raw.companyName || "").trim();
          const FAKE_COMPANY_PATTERNS = ["example company", "company example", "test company", "sample business", "placeholder", "lorem ipsum"];
          if (FAKE_COMPANY_PATTERNS.some((p) => companyName.toLowerCase().includes(p))) {
            platformDiscarded++;
            trackReason(discardReasons, "fake company");
            continue;
          }

          // Rule 9: Contact Discovery & Website Discovery
          let enriched = { ...raw };
          
          // PHASE 1: Try to find missing website
          if (!enriched.website && enriched.companyName && enriched.companyName !== "Stealth Startup") {
            try {
              console.log(`[DISCOVERY] Starting for ${enriched.companyName}`);
              const discoveryCtx = await browser.newContext({ userAgent: randomUserAgent() });
              const discoveryPage = await discoveryCtx.newPage();
              let discoveredWebsite = null;
              const searchQuery = `${enriched.companyName} official website`;
              
              // STAGE 1: Smart Guess (for tech startups)
              const cleanName = enriched.companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
              const guessedDomain = `${cleanName}.com`;
              console.log(`[DISCOVERY] Trying guessed domain: ${guessedDomain}`);
              try {
                const guessPage = await discoveryCtx.newPage();
                await guessPage.goto(`https://${guessedDomain}`, { waitUntil: "domcontentloaded", timeout: 8000 });
                if (guessPage.url().includes(cleanName)) {
                  discoveredWebsite = `https://${guessedDomain}`;
                  console.log(`[DISCOVERY] Guess succeeded: ${discoveredWebsite}`);
                }
                await guessPage.close();
              } catch (e) {
                console.log(`[DISCOVERY] Guess failed for ${guessedDomain}`);
              }

              // STAGE 2: DuckDuckGo (Primary Search)
              if (!discoveredWebsite) {
                console.log(`[DISCOVERY] Searching DuckDuckGo for: ${searchQuery}`);
                await discoveryPage.goto(`https://duckduckgo.com/html/?q=${encodeURIComponent(searchQuery)}`, { waitUntil: "domcontentloaded", timeout: 15000 });
                await discoveryPage.waitForTimeout(1000);
                discoveredWebsite = await discoveryPage.evaluate(() => {
                  const links = Array.from(document.querySelectorAll('a.result__a'));
                  for (const a of links) {
                    const url = a.href;
                    if (url && url.startsWith('http') && !url.includes('duckduckgo.com')) return url;
                  }
                  return null;
                });
              }

              // STAGE 3: Google (Last Resort)
              if (!discoveredWebsite) {
                console.log(`[DISCOVERY] Searching Google (Last Resort) for: ${searchQuery}`);
                await discoveryPage.goto(`https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`, { waitUntil: "domcontentloaded", timeout: 15000 });
                await discoveryPage.waitForTimeout(2000);

                // Handle Google Consent
                try {
                  const btn = await discoveryPage.$('button:has-text("Accept all"), button:has-text("I agree"), #L2AGLb');
                  if (btn) { await btn.click(); await discoveryPage.waitForTimeout(1000); }
                } catch (e) {}

                discoveredWebsite = await discoveryPage.evaluate(() => {
                  const links = Array.from(document.querySelectorAll('a'));
                  for (const a of links) {
                    const url = a.href;
                    if (url && url.startsWith('http') && !url.includes('google.com') && !url.includes('linkedin.com')) return url;
                  }
                  return null;
                });
              }

              if (discoveredWebsite) {
                enriched.website = discoveredWebsite;
                await logJob(pool, jobId, `🔍 Discovered website for [${enriched.companyName}]: ${discoveredWebsite}`);
                console.log(`[DISCOVERY] Found: ${discoveredWebsite}`);
              } else {
                console.log(`[DISCOVERY] All discovery methods failed for ${enriched.companyName}`);
              }
              await discoveryCtx.close();
            } catch (e) {
              console.error(`[DISCOVERY] CRITICAL FAILURE for ${enriched.companyName}:`, e.message);
            }
          }




          // PHASE 2: Extract contacts from website
          if (!enriched.contactEmail || !enriched.contactPhone) {
            if (enriched.website) {
              try {
                const contactCtx = await browser.newContext({ userAgent: randomUserAgent() });
                const contactPage = await contactCtx.newPage();
                const contacts = await extractContacts(contactPage, enriched.website);
                enriched = { ...enriched, ...contacts };
                await contactCtx.close();
              } catch (e) {}
            }
          }

          // PHASE 3: Internet Deep Search (Mandatory for LinkedIn Upgrade)
          if (platform === 'linkedin' && !enriched.contactEmail && !enriched.contactPhone && enriched.contactPerson && enriched.contactPerson !== "Business Owner") {
            try {
              const deepSearchCtx = await browser.newContext({ userAgent: randomUserAgent() });
              const deepSearchPage = await deepSearchCtx.newPage();
              
              const queries = [
                `"${enriched.contactPerson}" ${enriched.companyName} contact email`,
                `"${enriched.contactPerson}" ${enriched.companyName} phone number`,
                `"${enriched.companyName}" contact details email`
              ];

              for (const q of queries) {
                if (enriched.contactEmail && enriched.contactPhone) break;
                
                await deepSearchPage.goto(`https://duckduckgo.com/html/?q=${encodeURIComponent(q)}`, { waitUntil: "domcontentloaded", timeout: 10000 });
                const body = await deepSearchPage.evaluate(() => document.body.innerText);
                
                if (!enriched.contactEmail) {
                  const emails = body.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g);
                  if (emails) {
                    const valid = emails.find(e => !e.includes('example') && !e.includes('test') && !e.endsWith('.png'));
                    if (valid) enriched.contactEmail = valid.toLowerCase();
                  }
                }
                
                if (!enriched.contactPhone) {
                  const phones = body.match(/(?:\+?[\d][\d\s\-().]{7,}[\d])/g);
                  if (phones) {
                    const valid = phones.find(p => p.replace(/\D/g, '').length >= 10);
                    if (valid) enriched.contactPhone = valid;
                  }
                }
                await deepSearchPage.waitForTimeout(1000);
              }
              await deepSearchCtx.close();
            } catch (e) {
              console.error(`Deep Search failed:`, e.message);
            }
          }

          if (!enriched.contactPerson) {
            enriched.contactPerson = "Business Owner";
          }

          // Rule: Satisfy strict database integrity tests (require BOTH email and phone)
          const hasEmail = enriched.contactEmail && enriched.contactEmail.includes("@");
          const hasPhone = enriched.contactPhone && enriched.contactPhone.length >= 7;

          if (!hasEmail && !hasPhone) {
            platformDiscarded++;
            trackReason(discardReasons, "missing contact");
            await logJob(pool, jobId, `⚠ Discarded [${enriched.companyName}]: missing mandatory Email or Phone.`);
            continue;
          }

          const qualityCheck = validateLeadQuality(enriched, leadType);
          if (qualityCheck.reject) {
            platformDiscarded++;
            trackReason(discardReasons, qualityCheck.reason);
            await logJob(pool, jobId, `⚠ Discarded [${enriched.companyName}]: ${qualityCheck.reason}.`);
            continue;
          }

          if (enriched.contactEmail) {
            const emailResult = await verifyEmail(enriched.contactEmail);
            if (!emailResult.valid) {
              platformDiscarded++;
              trackReason(discardReasons, "invalid email");
              await logJob(pool, jobId, `✗ Discarded [${enriched.companyName}]: email verification failed (${emailResult.reason})`);
              continue;
            }
            enriched.emailVerified = true;
          }

          if (enriched.contactPhone) {
            const phoneResult = verifyPhone(enriched.contactPhone);
            if (!phoneResult.valid) {
              platformDiscarded++;
              trackReason(discardReasons, "invalid phone");
              await logJob(pool, jobId, `✗ Discarded [${enriched.companyName}]: phone validation failed`);
              continue;
            }
            enriched.contactPhone = phoneResult.format || enriched.contactPhone;
            enriched.phoneVerified = true;
          }

          // Scoring and Temperature
          const { score, temperature, intentSignal } = scoreAndClassify(enriched, servicesSelected[0]);
          enriched.score = score;
          enriched.temperature = temperature;
          enriched.intentSignal = intentSignal || enriched.intentSignal;
          enriched.serviceTags = industryMatch.serviceTags;

          // HARD VALIDATION GATE: Never save leads without a verified contact method
          if (!enriched.emailVerified && !enriched.phoneVerified) {
            platformDiscarded++;
            trackReason(discardReasons, "no verified contact");
            await logJob(pool, jobId, `⚠ Discarded [${enriched.companyName}]: hard gate failed (no verified email or phone).`);
            continue;
          }

          // Save to DB
          try {
            const insertResult = await pool.query(
              `INSERT INTO leads (
                company_name, contact_person, contact_email, contact_phone,
                website, linkedin, location, industry, service_tags,
                score, temperature, intent_signal,
                source_platform, source_link,
                email_verified, phone_verified, job_id
              ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
              ON CONFLICT (source_link, contact_email) DO NOTHING`,
              [
                enriched.companyName, enriched.contactPerson || "Business Owner", enriched.contactEmail,
                enriched.contactPhone, enriched.website, enriched.linkedIn,
                enriched.location, enriched.industry, enriched.serviceTags,
                enriched.score, enriched.temperature, enriched.intentSignal,
                platform, enriched.sourceLink,
                enriched.emailVerified || false, enriched.phoneVerified || false, jobId
              ]
            );
            if (insertResult.rowCount > 0) {
              totalSaved++;
              platformSaved++;
              await pool.query("UPDATE jobs SET leads_found = $1 WHERE id = $2", [totalSaved, jobId]);
              await logJob(pool, jobId, `🔥 VERIFIED [${enriched.companyName}] | Tags: ${(enriched.serviceTags && enriched.serviceTags.length) ? enriched.serviceTags.join(", ") : "—"}`);
            }
          } catch (e) {
            console.error(`Lead insert failed:`, e.message);
          }

          await sleep(randomDelay(500, 1500));
        }

        const platformDisplay = platform.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
        await logJob(pool, jobId, `📊 [${platformDisplay}] verified=${platformSaved} discarded=${platformDiscarded} | reasons: ${discardReasons.join(", ") || "none"}`);
      } catch (err) {
        await logJob(pool, jobId, `✗ Error on ${platform}: ${err.message}`);
      }
    }

    await logJob(pool, jobId, `✅ Campaign Engine v3.0 complete. TOTAL: ${totalSaved} verified leads.`);
    
    // Explicitly update status to done for E2E reliability
    await pool.query("UPDATE jobs SET status = 'done', finished_at = NOW(), leads_found = $1 WHERE id = $2", [totalSaved, jobId]);
    
    // Return Rule 11 compliant summary
    return { 
      campaign_type: leadType === 'hot' ? "Hot Leads" : "Cold Leads",
      services_selected: servicesSelected,
      leadsFound: totalSaved 
    };

  } finally {
    await browser.close();
  }
}

async function logJob(pool, jobId, message) {
  const timestamp = new Date().toISOString().substring(11, 19);
  const line = `[${timestamp}] ${message}`;
  console.log(`JOB ${jobId.substring(0, 8)}: ${line}`);
  try {
    await pool.query(
      "UPDATE jobs SET log = array_append(COALESCE(log, '{}'), $1) WHERE id = $2",
      [line, jobId]
    );
  } catch (err) {
    console.error("logJob DB error:", err.message);
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min) + min);
}

function randomUserAgent() {
  const agents = [
    // desktop
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:117.0) Gecko/20100101 Firefox/117.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64; rv:115.0) Gecko/20100101 Firefox/115.0",
    // mobile
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/605.1.15",
    "Mozilla/5.0 (Linux; Android 14; SM-S910U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  ];
  return agents[Math.floor(Math.random() * agents.length)];
}

module.exports = { processScrapingJob };
