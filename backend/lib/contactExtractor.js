// lib/contactExtractor.js
// Real browser-based contact discovery from company websites

const CONTACT_PAGES = ["/contact", "/contact-us", "/about", "/about-us", "/team", "/our-team", "/people", "/footer"];

const EMAIL_REGEX = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(?:\+?[\d][\d\s\-().]{7,}[\d])/g;

const BLOCKED_EMAIL_PREFIXES = [
  "info", "contact", "admin", "support", "help", "sales",
  "marketing", "hello", "mail", "noreply", "no-reply", "webmaster",
];

// Schema.org and common structured data
async function extractContacts(page, baseUrl) {
  const result = {
    contactEmail: null,
    contactPhone: null,
    contactPerson: null,
    linkedIn: null,
  };

  try {
    // Normalize URL
    const url = baseUrl.startsWith("http") ? baseUrl : `https://${baseUrl}`;

    // First try the homepage
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
    await page.waitForTimeout(2000);

    let html = await page.content();
    let emails = extractEmails(html);
    let phones = extractPhones(html);
    let linkedIn = extractLinkedIn(html);

    // Try contact/about pages if homepage didn't have contacts
    if (!emails.length || !phones.length) {
      for (const path of CONTACT_PAGES) {
        try {
          await page.goto(`${url}${path}`, { waitUntil: "domcontentloaded", timeout: 10000 });
          await page.waitForTimeout(1500);
          const pageHtml = await page.content();
          emails = [...emails, ...extractEmails(pageHtml)];
          phones = [...phones, ...extractPhones(pageHtml)];
          if (!linkedIn) linkedIn = extractLinkedIn(pageHtml);
          if (emails.length && phones.length) break;
        } catch {
          // Page not found, continue
        }
      }
    }

    // Deduplicate and filter
    const uniqueEmails = [...new Set(emails)];
    const uniquePhones = [...new Set(phones)];

    // Prefer personal emails over role-based
    const personalEmail = uniqueEmails.find(e => {
      const prefix = e.split("@")[0].toLowerCase();
      return !BLOCKED_EMAIL_PREFIXES.includes(prefix);
    }) || uniqueEmails[0] || null;

    result.contactEmail = personalEmail;
    result.contactPhone = uniquePhones[0] || null;
    result.linkedIn = linkedIn;

    // Try to extract person name from structured data / team pages
    result.contactPerson = await extractPersonName(page);
    // Fallback: derive from personal email (e.g. john.smith@company.com → "John Smith") for cold leads
    if (!result.contactPerson && personalEmail) {
      const local = personalEmail.split("@")[0];
      if (local && !BLOCKED_EMAIL_PREFIXES.includes(local.toLowerCase())) {
        const parts = local.split(/[._-]/).filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
        if (parts.length >= 2 && parts.every((p) => p.length > 1)) {
          result.contactPerson = parts.join(" ");
        }
      }
    }

  } catch (err) {
    // Website unreachable or timeout — return empty
  }

  return result;
}

function extractEmails(html) {
  const found = html.match(EMAIL_REGEX) || [];
  const FAKE_DOMAINS = ["example.com", "example.org", "test.com", "placeholder.com", "domain.com", "email.com"];
  return found
    .filter(e => !e.includes("example.") && !e.includes("test.") && !e.endsWith(".png") && !e.endsWith(".jpg"))
    .map(e => e.toLowerCase())
    .filter(e => {
      const domain = e.split("@")[1];
      if (!domain || !domain.includes(".")) return false;
      if (FAKE_DOMAINS.some(d => domain === d || domain.endsWith("." + d))) return false;
      if (domain.includes("sentry.") || domain.includes("wix.")) return false;
      return true;
    });
}

function extractPhones(html) {
  // Remove scripts and styles first
  const cleaned = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
                      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "");

  const found = cleaned.match(PHONE_REGEX) || [];
  return found
    .map(p => p.replace(/\s+/g, " ").trim())
    .filter(p => {
      const digits = p.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15;
    });
}

function extractLinkedIn(html) {
  const match = html.match(/https?:\/\/(?:www\.)?linkedin\.com\/(?:company|in)\/[a-zA-Z0-9_\-]+/);
  return match ? match[0] : null;
}

async function extractPersonName(page) {
  try {
    // Try schema.org Person markup
    const schemaData = await page.evaluate(() => {
      const scripts = document.querySelectorAll('script[type="application/ld+json"]');
      for (const s of scripts) {
        try {
          const data = JSON.parse(s.textContent);
          if (data["@type"] === "Person") return data.name;
          if (data["@type"] === "Organization" && data.founder) return data.founder.name;
        } catch {}
      }
      return null;
    });
    if (schemaData) return schemaData;

    // Try common team page patterns
    const names = await page.evaluate(() => {
      const selectors = [
        ".team-member h3", ".founder h2", ".ceo-name",
        '[class*="founder"]', '[class*="team"] h3', '[class*="member"] h4'
      ];
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el && el.textContent.trim().length > 2) return el.textContent.trim();
      }
      return null;
    });

    return names;
  } catch {
    return null;
  }
}

module.exports = { extractContacts };
