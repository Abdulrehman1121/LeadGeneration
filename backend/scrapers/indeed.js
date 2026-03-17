// scrapers/indeed.js
// Job board APIs for hot leads (companies actively hiring)

function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min) + min);
}

const JOB_TAGS = {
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
};

async function scrapeIndeed(page, { serviceType, leadType }) {
  const leads = [];
  if (leadType !== 'hot') return leads;

  const tag = JOB_TAGS[serviceType] || 'developer';

  // Helper: fetch a URL and parse JSON from page body
  async function fetchJSON(url) {
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForTimeout(randomDelay(1500, 2000));
      return await page.evaluate(() => {
        try {
          const raw = document.querySelector('pre')?.textContent ||
            document.body?.innerText || '';
          if (!raw || (raw[0] !== '{' && raw[0] !== '[')) return null;
          return JSON.parse(raw);
        } catch (e) { return null; }
      });
    } catch (e) {
      return null;
    }
  }

  // API 1: RemoteOK
  const remoteOK = await fetchJSON(`https://remoteok.com/api?tag=${tag}`);
  if (Array.isArray(remoteOK) && remoteOK.length > 1) {
    const jobs = remoteOK.filter(j => j.company && j.url);
    console.log(`RemoteOK: ${jobs.length} jobs`);
    const seen = new Set();
    for (const job of jobs.slice(0, 20)) {
      const company = job.company.replace(/&amp;/g, '&').replace(/&#39;/g, "'").trim();
      if (!company || seen.has(company)) continue;
      seen.add(company);
      leads.push({
        companyName: company,
        website: null,
        location: job.location || 'Remote',
        industry: serviceType,
        intentSignal: `Actively hiring: ${(job.position || '').replace(/<[^>]+>/g, '').substring(0, 100)}`,
        sourcePlatform: 'Indeed',
        sourceLink: job.url.startsWith('http') ? job.url : `https://remoteok.com${job.url}`,
      });
    }
    if (leads.length > 0) return leads;
  }

  // API 2: Jobicy
  const jobicy = await fetchJSON(`https://jobicy.com/api/v2/remote-jobs?count=20&tag=${tag}`);
  if (jobicy?.jobs?.length > 0) {
    console.log(`Jobicy: ${jobicy.jobs.length} jobs`);
    const seen = new Set();
    for (const job of jobicy.jobs) {
      if (!job.companyName || !job.url || seen.has(job.companyName)) continue;
      seen.add(job.companyName);
      leads.push({
        companyName: job.companyName.trim(),
        website: job.companyUrl || null,
        location: job.jobGeo || 'Remote',
        industry: serviceType,
        intentSignal: `Actively hiring: ${job.jobTitle || ''}`,
        sourcePlatform: 'Indeed',
        sourceLink: job.url,
      });
    }
    if (leads.length > 0) return leads;
  }

  // API 3: Arbeitnow
  const arb = await fetchJSON(`https://www.arbeitnow.com/api/job-board-api?search=${encodeURIComponent(tag.replace(/-/g, ' '))}`);
  if (arb?.data?.length > 0) {
    console.log(`Arbeitnow: ${arb.data.length} jobs`);
    const seen = new Set();
    for (const job of arb.data.slice(0, 20)) {
      if (!job.company_name || !job.url || seen.has(job.company_name)) continue;
      seen.add(job.company_name);
      leads.push({
        companyName: job.company_name.trim(),
        website: null,
        location: job.location || null,
        industry: serviceType,
        intentSignal: `Actively hiring: ${job.title || ''}`,
        sourcePlatform: 'Indeed',
        sourceLink: job.url,
      });
    }
  }

  // API 4: Remotive (another free job board API)
  if (leads.length === 0) {
    const remotive = await fetchJSON(`https://remotive.com/api/remote-jobs?category=${encodeURIComponent(tag)}&limit=20`);
    if (remotive?.jobs?.length > 0) {
      console.log(`Remotive: ${remotive.jobs.length} jobs`);
      const seen = new Set();
      for (const job of remotive.jobs) {
        if (!job.company_name || !job.url || seen.has(job.company_name)) continue;
        seen.add(job.company_name);
        leads.push({
          companyName: job.company_name.trim(),
          website: job.company_logo ? null : null,
          location: job.candidate_required_location || 'Remote',
          industry: serviceType,
          intentSignal: `Actively hiring: ${job.title || ''}`,
          sourcePlatform: 'Indeed',
          sourceLink: job.url,
        });
      }
    }
  }

  if (leads.length === 0) console.log('Indeed: all job APIs unreachable');
  return leads;
}

module.exports = { scrapeIndeed };