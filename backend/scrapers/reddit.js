// scrapers/reddit.js
// Scrapes r/smallbusiness, r/Entrepreneur for real business owners needing services

const SERVICE_SUBREDDITS = {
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
};

// Strong buyer intent signals
const BUYER_KEYWORDS = [
  "looking for web developer", "need seo expert", "hiring mobile app developer",
  "recommend a marketing agency", "looking for ui/ux designer",
  "help building a saas product", "ai automation solutions", "need chatbot developer",
  "looking for", "need a", "need an", "need help with", "looking to hire",
  "want to build", "anyone recommend", "how much does it cost",
  "cost to build", "who can build", "seeking a", "want to create",
  "need someone to", "quote for", "any good agency", "trying to find",
];

// Skip freelancers, spam, irrelevant
const SKIP_KEYWORDS = [
  "for hire", "[for hire]", "i can ", "i do ", "my services",
  "available for work", "i offer", "i build", "i create", "i design",
  "i develop", "hire me", "my portfolio", "check out my",
  "data annotation", "data labeling", "ugc creator", "bookkeeper",
  "virtual assistant", "phone job", "cash app", "venmo", "paypal",
  "side hustle", "make money", "earn money", "sales rep",
  "commission based", "showoff saturday", "show off",
  "[for hire]", "available now",
];

const EMAIL_REGEX = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
const URL_REGEX = /https?:\/\/(?!(?:reddit|discord|imgur|i\.redd|v\.redd|youtube|youtu\.be)\.)[a-zA-Z0-9\-]+\.[a-zA-Z]{2,}[^\s<>"')\\[\]]*(?<!\))/g;
const BAD_EMAILS = new Set(["reddit@reddit.com", "noreply@reddit.com"]);

// Junk name patterns — these are not real company names
const JUNK_PATTERNS = [
  /^(website|web|app|saas|tool|platform|software|service|product|company)$/i,
  /^(i have verified|i am building|im building|we are building)/i,
  /^(linkedin|google|facebook|instagram|twitter|tiktok)\s/i,
  /^(the |a |an |my |our )/i,
  /\s(outreach|scraper|automation|bot)$/i,
  /^[a-z]+ [a-z]+$/, // two lowercase words = Reddit username
  /^\d/, // starts with number
  /^.{1,2}$/, // too short
  /^.{61,}$/, // too long
];

function isJunk(name) {
  if (!name) return true;
  return JUNK_PATTERNS.some(p => p.test(name.trim()));
}

function extractContactInfo(post) {
  const text = `${post.title}\n${post.selftext || ''}`;
  
  // 1. Extract Person Name
  let contactPerson = null;
  const nameMatch = text.match(/(?:hi|hello|hey|my name is|i'm|i am)\s+([A-Z][a-z]{1,15}(?:\s+[A-Z][a-z]{1,15})?)/i);
  if (nameMatch && !isJunk(nameMatch[1])) {
    contactPerson = nameMatch[1];
  }

  // 2. Extract Company Name
  let companyName = null;
  const q = text.match(/["""''`]([A-Z][a-zA-Z0-9\s&.,'\-]{2,40})["""''`]/);
  if (q?.[1] && !isJunk(q[1])) companyName = q[1].trim();
  
  if (!companyName) {
    const c = text.match(/(?:called|named)\s+([A-Z][a-zA-Z0-9\s&.\-]{2,35})(?:[.,\n]|\s+and|\s+we|$)/im);
    if (c?.[1] && !isJunk(c[1])) companyName = c[1].trim();
  }
  
  if (!companyName) {
    const b = text.match(/my\s+(?:company|business|startup|agency|brand|shop|firm)\s+(?:is\s+called\s+|is\s+named\s+|is\s+)?([A-Z][a-zA-Z0-9\s&.\-]{2,35})(?:[.,\n]|$)/im);
    if (b?.[1] && !isJunk(b[1])) companyName = b[1].trim();
  }

  // Domain name → company name
  if (!companyName) {
    const urlMatch = text.match(/https?:\/\/(?:www\.)?([a-zA-Z0-9][a-zA-Z0-9\-]{2,})\.[a-zA-Z]{2,}/);
    if (urlMatch?.[1]) {
      companyName = urlMatch[1].replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    }
  }

  return { companyName: companyName || "Stealth Startup", contactPerson };
}

async function scrapeReddit(page, { serviceType, leadType }) {
  const leads = [];
  const subreddits = SERVICE_SUBREDDITS[serviceType] || ["r/smallbusiness", "r/Entrepreneur"];

  for (const subreddit of subreddits.slice(0, 3)) {
    if (leads.length >= 15) break;
    try {
      await page.goto(`https://www.reddit.com/${subreddit}/new.json?limit=100`, {
        waitUntil: "domcontentloaded", timeout: 20000,
      });
      await page.waitForTimeout(2000);

      const content = await page.content();
      // Try to find JSON in several potential structures
      let jsonData = null;
      const preMatch = content.match(/<pre[^>]*>([\s\S]*?)<\/pre>/);
      const bodyText = await page.evaluate(() => document.body.innerText);
      
      try {
        if (preMatch) {
          jsonData = JSON.parse(preMatch[1]);
        } else {
          jsonData = JSON.parse(bodyText);
        }
      } catch (e) {
        // Last resort: find anything that looks like a JSON object in the text
        const firstBrace = bodyText.indexOf('{');
        const lastBrace = bodyText.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1) {
          try {
            jsonData = JSON.parse(bodyText.substring(firstBrace, lastBrace + 1));
          } catch (e2) { continue; }
        } else { continue; }
      }

      if (!jsonData?.data?.children) continue;
      for (const { data: post } of jsonData.data.children) {
        if (leads.length >= 15) break;

        const fullLower = `${post.title} ${post.selftext || ''}`.toLowerCase();

        // Must have buyer intent
        if (!BUYER_KEYWORDS.some(kw => fullLower.includes(kw))) continue;
        // Skip spam
        if (SKIP_KEYWORDS.some(kw => fullLower.includes(kw))) continue;
        // Skip invalid authors
        if (!post.author || post.author === '[deleted]' || post.author === 'AutoModerator') continue;
        // Skip very short titles
        if (post.title.length < 20) continue;

        const { companyName, contactPerson } = extractContactInfo(post);
        // Skip if we can't find a company name and it's not a stealth startup mention
        if (!companyName && !contactPerson) continue;

        const emails = (post.selftext?.match(EMAIL_REGEX) || [])
          .filter(e => !BAD_EMAILS.has(e.toLowerCase()));

        const rawUrls = post.selftext?.match(URL_REGEX) || [];
        let website = null;
        for (const u of rawUrls) {
          const clean = u.replace(/[)\].,]+$/, '').trim();
          if (clean.startsWith('http') && clean.length > 10) { website = clean; break; }
        }
        if (!website && post.url?.startsWith('http') && !post.url.includes('reddit.com')) {
          website = post.url;
        }

        leads.push({
          companyName,
          contactPerson,
          contactEmail: emails[0] || null,
          contactPhone: null,
          website,
          location: null,
          industry: serviceType,
          intentSignal: post.title.substring(0, 200),
          sourcePlatform: 'reddit',
          sourceLink: `https://reddit.com${post.permalink}`,
        });
      }
    } catch (err) {
      console.error(`Reddit error ${subreddit}:`, err.message);
    }
  }

  return leads;
}

module.exports = { scrapeReddit };