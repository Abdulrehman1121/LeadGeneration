// scrapers/crunchbase.js
// Uses GitHub REST API — fetches org list then enriches with profile data

function randomDelay(min, max) {
  return Math.floor(Math.random() * (max - min) + min);
}

const SEARCH_TERMS = {
  "website-dev": "web development agency",
  "mobile-app": "mobile app development",
  "saas": "saas platform",
  "saas-dev": "saas platform",
  "ui-ux": "ui ux design",
  "seo": "seo agency",
  "digital-marketing": "digital marketing",
  "ai-automation": "ai automation",
  "chatbot": "chatbot",
  "erp-crm": "crm software",
  "branding": "branding agency",
  "machine-learning": "machine learning",
  "social-media": "social media marketing",
};

async function scrapeCrunchbase(page, { serviceType, leadType }) {
  const leads = [];
  const term = SEARCH_TERMS[serviceType] || "software company";

  try {
    // Step 1: Search GitHub orgs via API
    const searchUrl = `https://api.github.com/search/users?q=${encodeURIComponent(term + ' type:org')}&sort=followers&order=desc&per_page=20`;

    await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(randomDelay(1500, 2500));

    const searchData = await page.evaluate(() => {
      try {
        const raw = document.querySelector('pre')?.textContent ||
          document.body?.innerText || '';
        return JSON.parse(raw);
      } catch (e) { return null; }
    });

    const orgs = searchData?.items || [];
    if (orgs.length === 0) {
      console.log('GitHub API: no orgs found (rate limit or no results)');
      return leads;
    }

    console.log(`GitHub API orgs: ${orgs.length}`);

    // Step 2: Enrich each org one by one (avoids parallel fetch issues in Playwright)
    for (const org of orgs.slice(0, 15)) {
      try {
        const profileUrl = `https://api.github.com/users/${org.login}`;
        await page.goto(profileUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
        await page.waitForTimeout(randomDelay(500, 1000));

        const profile = await page.evaluate(() => {
          try {
            const raw = document.querySelector('pre')?.textContent ||
              document.body?.innerText || '';
            return JSON.parse(raw);
          } catch (e) { return null; }
        });

        if (!profile || profile.message === 'Not Found') continue;

        // Build clean company name
        let companyName = profile.name || profile.login;
        if (!companyName) continue;

        // Capitalize if all lowercase
        if (companyName === companyName.toLowerCase()) {
          companyName = companyName
            .replace(/[-_]/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase())
            .trim();
        }

        // Clean website URL
        let website = profile.blog || null;
        if (website && !website.startsWith('http')) {
          website = 'https://' + website;
        }
        // Skip invalid URLs
        if (website && (!website.includes('.') || website.length < 8)) {
          website = null;
        }

        const intentSignal = profile.bio ||
          (profile.company ? `Works with ${profile.company}` : null) ||
          `Tech organization on GitHub — ${profile.public_repos || 0} public repos`;

        leads.push({
          companyName,
          website,
          location: profile.location || null,
          industry: serviceType,
          intentSignal: intentSignal?.substring(0, 200),
          sourcePlatform: 'Crunchbase',
          sourceLink: `https://github.com/${profile.login}`,
        });

      } catch (e) {
        // Skip failed org, continue
      }
    }

    console.log(`Crunchbase (GitHub) final leads: ${leads.length}`);

  } catch (err) {
    console.error('GitHub API error:', err.message);
  }

  return leads;
}

module.exports = { scrapeCrunchbase };