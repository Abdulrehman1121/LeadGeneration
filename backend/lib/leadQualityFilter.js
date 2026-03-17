// lib/leadQualityFilter.js
// Lead Intelligence: reject job postings, freelancer requests, non–decision-makers.
// Hot leads = business owners/founders/decision makers who need a service, NOT job posts or help-seekers.

// ─── Job posting / hiring patterns (reject: these are employers posting roles, not clients) ───
const JOB_POST_PATTERNS = [
  /^hiring\s+/i,
  /^we('re|\s+are)\s+hiring/i,
  /^looking\s+for\s+(a\s+)?(web\s+)?developer/i,
  /^looking\s+for\s+(a\s+)?(seo\s+)?expert/i,
  /^looking\s+for\s+marketing\s+intern/i,
  /^need\s+(seo|web|mobile|marketing)\s+expert/i,
  /^need\s+(a\s+)?(web\s+)?developer/i,
  /^need\s+marketing\s+intern/i,
  /open\s+position/i,
  /position\s+available/i,
  /developer\s+wanted/i,
  /designer\s+wanted/i,
  /intern\s+wanted/i,
  /join\s+our\s+team/i,
  /now\s+hiring/i,
  /job\s+posting/i,
  /we\s+are\s+recruiting/i,
  /careers?\s*:/i,
  /hiring\s+manager/i,
  /looking\s+to\s+hire/i,
  /\[hiring\]/i,
  /\[job\]/i,
  /hiring\s+web\s+developer/i,
  /need\s+seo\s+expert/i,
  /looking\s+for\s+marketing\s+intern/i,
  /intern\s+position/i,
  /junior\s+developer\s+position/i,
  /looking\s+for\s+(a\s+)?job/i,
  /need\s+internship/i,
  /open\s+to\s+work/i,
  /entry\s+level/i,
  /junior\s+position/i,
  /hiring\s+developer/i,
];

// ─── Freelancer / help-seeker patterns (reject: not decision-makers seeking agency) ───
const FREELANCER_HELP_PATTERNS = [
  /for\s+hire/i,
  /available\s+for\s+work/i,
  /hire\s+me/i,
  /i\s+can\s+(build|design|develop)/i,
  /i\s+offer\s+/i,
  /looking\s+for\s+advice/i,
  /need\s+help\s+with\s+my\s+(homework|assignment)/i,
  /student\s+(looking|here)/i,
  /i'm\s+a\s+student/i,
  /junior\s+developer\s+looking/i,
  /portfolio\s+review/i,
  /rate\s+my\s+/i,
  /feedback\s+on\s+my/i,
  /showoff\s+saturday/i,
  /\[for\s+hire\]/i,
  /available\s+now\s+for/i,
  /freelancer\s+available/i,
  /student\s+project/i,
];

// Roles we REJECT (job posters, interns, recruiters — not decision-makers) ───
const REJECTED_ROLES = new Set([
  "intern", "internship", "junior developer", "junior designer", "hr", "hr recruiter",
  "recruiter", "hiring manager", "job poster", "talent acquisition",
  "student", "freelancer", "contractor", "gig worker", "volunteer",
  "entry level", "graduate", "trainee", "apprentice",
]);

// Decision-maker roles we PRIORITIZE (used in scoring; not rejection) ───
const DECISION_MAKER_ROLES = new Set([
  "founder", "co-founder", "ceo", "owner", "director", "managing director",
  "head of marketing", "cto", "cmo", "cfo", "coo", "product manager",
  "vp", "vice president", "partner", "principal", "chief",
]);

// Person name: must look like "First Last" or "First M. Last", not a company or placeholder ───
const NOT_PERSON_PATTERNS = [
  /^(company|business|startup|agency|team|admin|user|unknown|n\/?a)$/i,
  /^(the|a|an)\s+/i,
  /^(inc|llc|ltd|corp|co\.?|company)$/i,
  /@/,           // email
  /^\d+$/,       // only digits
  /^.{0,2}$/,    // too short
  /^.{51,}$/,    // too long (likely company name)
  /\b(restaurant|dental|law\s+firm|clinic|shop|store)\b/i,  // company type as name
];

const ACCEPT_INTENT_PATTERNS = [
  /launched\s+startup/i,
  /scaling\s+our\s+company/i,
  /website\s+is\s+outdated/i,
  /we\s+need\s+a\s+developer/i,
  /building\s+a\s+product/i,
  /looking\s+for\s+(an\s+)?agency/i,
  /need\s+marketing\s+help/i,
  /growing\s+our\s+business/i,
  /looking\s+for\s+saas\s+tool/i,
  /just\s+raised\s+funding/i,
];

/**
 * Returns { reject: true, reason } if the lead is a job post, freelancer request, or help question.
 * Special v3.0 logic: some "looking for developer" might be accepted if it sounds like a project, 
 * but prioritize specific intent signals.
 */
function checkJobPostOrFreelancer(intentSignal, title, fullText) {
  const combined = [intentSignal, title, fullText].filter(Boolean).join(" ");

  // Rule 6: Accept these even if they match job patterns partially
  for (const pattern of ACCEPT_INTENT_PATTERNS) {
    if (pattern.test(combined)) {
      return { reject: false }; 
    }
  }

  for (const pattern of JOB_POST_PATTERNS) {
    if (pattern.test(combined)) {
      return { reject: true, reason: "job_posting" };
    }
  }
  for (const pattern of FREELANCER_HELP_PATTERNS) {
    if (pattern.test(combined)) {
      return { reject: true, reason: "freelancer_or_help_request" };
    }
  }
  return { reject: false };
}

/**
 * Returns true if the role/title is one we reject (intern, recruiter, etc.).
 */
function isRejectedRole(roleOrTitle) {
  if (!roleOrTitle || typeof roleOrTitle !== "string") return false;
  const normalized = roleOrTitle.toLowerCase().trim();
  if (!normalized) return false;
  for (const rejected of REJECTED_ROLES) {
    if (normalized.includes(rejected)) return true;
  }
  return false;
}

/**
 * Returns true if the company name is too generic or a placeholder.
 */
function isGenericCompanyName(name) {
  if (!name || typeof name !== "string") return true;
  const lower = name.toLowerCase().trim();
  const generic = ["unknown", "business", "company", "n/a", "none", "local business", "my startup"];
  return generic.includes(lower) || lower.length < 2;
}

/**
 * Returns true if the role/title indicates a decision-maker (for scoring).
 */
function isDecisionMakerRole(roleOrTitle) {
  if (!roleOrTitle || typeof roleOrTitle !== "string") return false;
  const normalized = roleOrTitle.toLowerCase().trim();
  for (const dm of DECISION_MAKER_ROLES) {
    if (normalized.includes(dm)) return true;
  }
  return false;
}

/**
 * Returns true if name looks like a real person name (Full Name required).
 * Rejects: empty, company names, placeholders, single word (unless acceptable).
 */
function hasValidPersonName(name) {
  if (!name || typeof name !== "string") return false;
  const trimmed = name.trim();
  if (trimmed.length < 3 || trimmed.length > 50) return false;

  const lower = trimmed.toLowerCase();
  for (const pattern of NOT_PERSON_PATTERNS) {
    if (pattern.test(trimmed) || pattern.test(lower)) return false;
  }

  // Require at least two “words” (First Last or First M. Last)
  const words = trimmed.split(/\s+/).filter((w) => w.length > 0);
  if (words.length < 2) return false;

  // First and last should not be all caps acronyms (e.g. "CEO CFO")
  const firstWord = words[0];
  if (firstWord.length <= 3 && firstWord === firstWord.toUpperCase()) return false;

  return true;
}

/**
 * Full quality check: job post, freelancer, rejected role, valid person name.
 * Returns { reject: true, reason } if lead should be discarded.
 */
function validateLeadQuality(lead, leadType) {
  const intent = lead.intentSignal || "";
  const title = lead.companyName || ""; 
  const text = [intent, lead.industry, lead.contactPerson].filter(Boolean).join(" ");

  const jobCheck = checkJobPostOrFreelancer(intent, title, text);
  if (jobCheck.reject) {
    return { reject: true, reason: jobCheck.reason };
  }

  const role = lead.role || lead.industry || "";
  
  if (isRejectedRole(role)) {
    return { reject: true, reason: "rejected_role" };
  }

  if (isGenericCompanyName(lead.companyName)) {
    return { reject: true, reason: "generic_company_name" };
  }

  if (leadType === 'hot') {
    // For hot leads, we still want a valid name if it's provided
    if (lead.contactPerson && lead.contactPerson !== "Business Owner") {
      if (!hasValidPersonName(lead.contactPerson)) {
        return { reject: true, reason: "invalid_person_name" };
      }
    }
    return { reject: false }; 
  }
  
  // Cold leads: mandatory name validation
  if (!lead.contactPerson || lead.contactPerson === "Business Owner") {
    return { reject: true, reason: "missing_contact_person" };
  }

  if (!hasValidPersonName(lead.contactPerson)) {
    return { reject: true, reason: "invalid_person_name" };
  }

  return { reject: false };
}

module.exports = {
  checkJobPostOrFreelancer,
  isRejectedRole,
  isDecisionMakerRole,
  hasValidPersonName,
  validateLeadQuality,
  DECISION_MAKER_ROLES,
  REJECTED_ROLES,
};
