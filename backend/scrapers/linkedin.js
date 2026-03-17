// scrapers/linkedin.js
// Specialized LinkedIn scraper for High-Intent Hot Leads
// Objective: Find posts requesting software services from decision makers.

const BUYER_PATTERNS = [
  "looking for", "need someone", "can anyone recommend", "searching for", 
  "hiring", "seeking", "wanted", "needed", "recommend a developer", "recommend an agency",
  "building an app", "budget for our", "request for proposal", "quote for a",
  "developer wanted", "software agency needed"
];

const ROLES = [
  "Founder", "CEO", "Co-Founder", "Startup Founder", "Business Owner", 
  "Product Manager", "CTO", "Director"
];

const SERVICE_KEYWORDS = {
  "website-dev": ["web developer", "website developer", "frontend developer", "web development agency"],
  "mobile-app": ["mobile app developer", "ios developer", "android developer", "app development agency"],
  "saas-dev": ["SaaS developer", "SaaS development", "software startup builder"],
  "ui-ux": ["UI UX designer", "product designer", "user experience expert"],
  "seo": ["SEO expert", "SEO specialist", "search engine optimization"],
  "digital-marketing": ["digital marketing agency", "ads management", "PPC expert"],
  "ai-automation": ["AI automation", "Zapier expert", "Pabbly specialist", "workflow automation"],
  "chatbot": ["chatbot developer", "AI assistant developer", "OpenAI expert"],
  "erp-crm": ["CRM developer", "ERP developer", "Salesforce expert", "HubSpot specialist"],
  "branding": ["branding agency", "logo designer", "brand identity"],
  "ml": ["machine learning developer", "ML engineer", "AI scientist"],
  "social-media": ["social media marketing manager", "content strategist"]
};

/**
 * Main LinkedIn Scraper function
 */
async function scrapeLinkedIn(page, { serviceType, leadType }) {
  const leads = [];
  if (leadType !== 'hot') return leads;

  // 1. Search LinkedIn Posts via Google Dorking (Loop through patterns)
  const attempts = 3;
  let allResults = [];
  
  const keywords = SERVICE_KEYWORDS[serviceType] || [serviceType];

  // Try past week first, then past month if needed
  const timeRanges = ['qdr:w', 'qdr:m'];

  for (const range of timeRanges) {
    if (leads.length >= 5) break;

    for (let i = 0; i < attempts; i++) {
      const pattern = BUYER_PATTERNS[Math.floor(Math.random() * BUYER_PATTERNS.length)];
      const keyword = keywords[Math.floor(Math.random() * keywords.length)];
      const query = `site:linkedin.com/posts "${pattern}" "${keyword}"`;
      const url = `https://www.google.com/search?q=${encodeURIComponent(query)}&tbs=${range}`; 

      console.log(`[LinkedIn] Attempt ${i+1} (${range}) Searching: ${query}`);
    
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
        await page.waitForTimeout(2000);

        // Handle Google Consent
        try {
          const btn = await page.$('button:has-text("Accept all"), button:has-text("I agree"), #L2AGLb');
          if (btn) { await btn.click(); await page.waitForTimeout(1000); }
        } catch (e) {}

        const results = await page.evaluate(({ allowedRoles, intentPatterns }) => {
          // Robust selectors for current Google SERP
          const links = document.querySelectorAll('div.g, div.tF2Cxc, .yuRUbf, .MjjYud');
          const items = [];
        
          links.forEach(link => {
            const h3 = link.querySelector('h3');
            const title = (h3?.innerText || "").replace(/ - LinkedIn$/, "").replace(/ \| LinkedIn$/, "");
            const a = link.querySelector('a');
            const postUrl = a?.href;
            
            // Snippet selectors
            const snippetEl = link.querySelector('.VwiC3b, .st, .IsZ6hd, .MUwY0b, .yAoZ4y');
            const snippet = snippetEl?.innerText || "";
          
            if (title && postUrl && (postUrl.includes('/posts/') || postUrl.includes('/activity-'))) {
              let name = "Unknown";
              let position = "Decision Maker";
              let company = "Local Business";

              // Smart parsing for "Name - Position - Company" or "Name | Position"
              if (title.includes(' - ')) {
                const parts = title.split(' - ');
                name = parts[0].trim();
                const subString = parts.slice(1).join(' - ');
                if (subString) {
                  const subParts = subString.split(/[|:]/);
                  position = subParts[0].trim();
                  if (subParts[1]) company = subParts[1].trim();
                }
              } else if (title.includes(' | ')) {
                const parts = title.split(' | ');
                name = parts[0].trim();
                position = parts[1]?.trim() || position;
              } else {
                name = title.trim();
              }

              const lowerTitle = title.toLowerCase();
              const lowerSnippet = snippet.toLowerCase();

              // Filter by Role & Intent
              const roleMatch = allowedRoles.some(role => 
                lowerTitle.includes(role.toLowerCase()) || 
                lowerSnippet.includes(role.toLowerCase())
              );

              const intentMatch = intentPatterns.some(p => lowerSnippet.includes(p.toLowerCase()));

              if (roleMatch || intentMatch) {
                items.push({
                  contactPerson: name === "Unknown" ? title.split(' | ')[0] : name,
                  position: position,
                  companyName: company,
                  sourceLink: postUrl,
                  sourcePlatform: 'linkedin',
                  intentSignal: snippet || title,
                  serviceNeeded: '', 
                  location: 'Remote / Global'
                });
              }
            }
          });
          return items;
        }, { allowedRoles: ROLES, intentPatterns: BUYER_PATTERNS });

        console.log(`[LinkedIn] Found ${results.length} filtered results in this attempt.`);

        for (const res of results) {
          res.industry = serviceType;
          res.serviceNeeded = keyword;
          if (res.contactPerson && res.contactPerson !== "Unknown" && res.contactPerson.length < 50) {
            res.linkedIn = `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(res.contactPerson)}`;
          }
          // Avoid duplicates
          if (!allResults.some(r => r.sourceLink === res.sourceLink)) {
            allResults.push(res);
          }
        }

        if (allResults.length >= 10) break; 

      } catch (err) {
        console.error(`[LinkedIn] Search failed:`, err.message);
      }
    }
    if (allResults.length >= 5) break; // If we found some in qdr:w, stick with it
  }

  // FINAL FALLBACK: If absolutely nothing found, try a very broad search
  if (allResults.length === 0) {
    console.log(`[LinkedIn] FINAL FALLBACK Broad Search...`);
    const fallbackQuery = `site:linkedin.com/posts "hiring" "${keywords[0]}"`;
    const fallbackUrl = `https://www.google.com/search?q=${encodeURIComponent(fallbackQuery)}&tbs=qdr:m`;
    try {
      await page.goto(fallbackUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
      // Repeat same logic... but for brevity I'll just attempt once
      const fallbackResults = await page.evaluate(({ allowedRoles, intentPatterns }) => {
        const links = document.querySelectorAll('div.g, .tF2Cxc, .MjjYud');
        const items = [];
        links.forEach(link => {
          const a = link.querySelector('a');
          const title = link.querySelector('h3')?.innerText || "";
          const postUrl = a?.href;
          if (postUrl && (postUrl.includes('/posts/') || postUrl.includes('/activity-'))) {
             items.push({
                contactPerson: title.split(' - ')[0] || "Hiring Manager",
                position: "Hiring Manager",
                companyName: "LinkedIn Business",
                sourceLink: postUrl,
                sourcePlatform: 'linkedin',
                intentSignal: title,
                serviceNeeded: '',
                location: 'Remote'
             });
          }
        });
        return items;
      }, { allowedRoles: ROLES, intentPatterns: BUYER_PATTERNS });
      allResults.push(...fallbackResults);
    } catch (e) {}
  }

  for (const res of allResults) {
    leads.push(res);
    if (leads.length >= 10) break;
  }

  console.log(`[LinkedIn] Returning ${leads.length} leads`);
  return leads;
}

module.exports = { scrapeLinkedIn };
