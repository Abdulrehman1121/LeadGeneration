// lib/leadScorer.js
// Lead scoring for B2B client discovery.
// Model: Decision maker +30, Verified email +20, Verified phone +20, Company website +10, Growth +10
// Classification: 70+ = Hot, 40–69 = Warm, 0–39 = Reject (do not save)

const { isDecisionMakerRole } = require("./leadQualityFilter");

const PLATFORM_LEAD_TYPE = {
  // Always HOT (if intent signal found)
  "linkedin":     "hot",
  "twitter":      "hot",
  "reddit":       "hot",
  "product-hunt": "hot",
  "indiehackers": "hot",
  "facebook":     "hot",

  // Always WARM
  "indeed":       "warm",
  "glassdoor":    "warm",
  "wellfound":    "warm",
  "remoteok":     "warm",

  // Always COLD — no exceptions — ever
  "google-maps":  "cold",
  "yelp":         "cold",
  "yellow-pages": "cold",
  "bbb":          "cold",
  "clutch":       "cold",
  "bark":         "cold",
  "angi":         "cold",
  "houzz":        "cold",
  "justdial":     "cold",
  "trustpilot":   "cold",
};

function assignLeadType(sourcePlatform, intentSignalFound = false) {
  const platformType = PLATFORM_LEAD_TYPE[sourcePlatform];

  if (!platformType) {
    return "cold"; // safe fallback
  }

  // For HOT platforms: demote to WARM if no intent signal found
  if (platformType === "hot" && !intentSignalFound) {
    return "warm";
  }

  // For COLD platforms: ALWAYS cold regardless of anything
  if (platformType === "cold") {
    return "cold";
  }

  return platformType;
}

function calculateLeadScore(lead) {
  let score = 0;

  // Base score by lead type
  const baseScore = {
    "hot":  70,
    "warm": 40,
    "cold": 20,
  };
  score = baseScore[lead.temperature] || 20;

  // Bonus: email verified
  if (lead.emailVerified) score += 10;

  // Bonus: phone verified
  if (lead.phoneVerified) score += 10;

  // Bonus: decision maker role found (hot only)
  if (lead.temperature === "hot" && lead.role &&
      /founder|ceo|owner|cto|director/i.test(lead.role)) {
    score += 10;
  }

  // Bonus: service tags match
  if (lead.serviceTags && lead.serviceTags.length > 0) {
    score += Math.min(lead.serviceTags.length * 5, 10);
  }

  // Cold lead bonus: no website (higher opportunity for web-dev etc)
  if (lead.temperature === "cold" && lead.coldSignals && lead.coldSignals.includes("no website listed")) {
    score += 10;
  }

  return Math.min(score, 100);
}

function scoreAndClassify(lead, serviceType) {
  const platformKey = (lead.sourcePlatform || "").toLowerCase().replace(/\s+/g, '-');
  
  // Extract explicit intent if specified or check for text matching intent
  const text = [
    lead.intentSignal || "",
    lead.companyName || "",
  ].join(" ").toLowerCase();
  
  const hasIntentSignal = lead.intentSignal && lead.intentSignal.length > 5 && !lead.intentSignal.toLowerCase().includes('local business');

  lead.temperature = assignLeadType(platformKey, hasIntentSignal);
  
  // Backwards compatibility assignment for calculation
  lead.role = lead.contactPerson || lead.role; 

  const score = calculateLeadScore(lead);

  return { 
    score, 
    temperature: lead.temperature.charAt(0).toUpperCase() + lead.temperature.slice(1), 
    intentSignal: lead.intentSignal || "Discovered Lead" 
  };
}

module.exports = { scoreAndClassify };
