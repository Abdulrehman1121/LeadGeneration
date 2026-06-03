# lib/leadScorer.py
# Lead scoring for B2B client discovery.

import re
from lib.leadQualityFilter import isDecisionMakerRole

PLATFORM_LEAD_TYPE = {
    # HOT platforms (social/intent platforms)
    "linkedin":      "hot",
    "twitter":       "hot",
    "x":             "hot",
    "reddit":        "hot",
    "product-hunt":  "hot",
    "indiehackers":  "hot",
    "facebook":      "hot",
    "instagram":     "hot",
    "youtube":       "hot",
    "tiktok":        "hot",
    "quora":         "hot",
    "discord":       "hot",
    "wellfound":     "hot",
    "crunchbase":    "hot",
    "behance":       "hot",
    "dribbble":      "hot",

    # WARM platforms
    "indeed":        "warm",
    "glassdoor":     "warm",
    "remoteok":      "warm",

    # COLD platforms
    "google-maps":   "cold",
    "yelp":          "cold",
    "yellow-pages":  "cold",
    "bbb":           "cold",
    "clutch":        "cold",
    "bark":          "cold",
    "angi":          "cold",
    "houzz":         "cold",
    "justdial":      "cold",
    "trustpilot":    "cold",
}

def assignLeadType(source_platform, intent_signal_found=False):
    platform_key = source_platform.lower().strip().replace(" ", "-")
    platform_type = PLATFORM_LEAD_TYPE.get(platform_key, "cold")

    # For HOT platforms: demote to WARM if no intent signal found
    # BUT if user wants "Only Hots", we should classify as hot if intent is found,
    # or keep it as hot if the platform indicates it.
    # To match original logic exactly:
    if platform_type == "hot" and not intent_signal_found:
        return "warm"

    if platform_type == "cold":
        return "cold"

    return platform_type

def calculateLeadScore(lead):
    score = 0
    temp = (lead.get("temperature") or "Cold").lower()

    # Base score by lead type
    base_scores = {
        "hot": 70,
        "warm": 40,
        "cold": 20,
    }
    score = base_scores.get(temp, 20)

    # Bonus: email verified
    if lead.get("emailVerified") or lead.get("email_verified"):
        score += 10

    # Bonus: phone verified
    if lead.get("phoneVerified") or lead.get("phone_verified"):
        score += 10

    # Bonus: decision maker role found (hot only)
    role = lead.get("role") or lead.get("contactPerson") or lead.get("contact_person") or ""
    if temp == "hot" and role and re.search(r"founder|ceo|owner|cto|director", role, re.IGNORECASE):
        score += 10

    # Bonus: service tags match
    service_tags = lead.get("serviceTags") or lead.get("service_tags") or []
    if service_tags:
        score += min(len(service_tags) * 5, 10)

    # Cold lead bonus: no website (higher opportunity for web-dev etc)
    cold_signals = lead.get("coldSignals") or lead.get("cold_signals") or []
    if temp == "cold" and "no website listed" in cold_signals:
        score += 10

    return min(score, 100)

def scoreAndClassify(lead, service_type):
    platform_key = (lead.get("sourcePlatform") or lead.get("source_platform") or "").lower().replace(" ", "-")
    
    intent_signal = lead.get("intentSignal") or lead.get("intent_signal") or ""
    
    # Check for text matching intent
    has_intent_signal = bool(intent_signal and len(intent_signal) > 5 and 'local business' not in intent_signal.lower())

    temp = assignLeadType(platform_key, has_intent_signal)
    lead["temperature"] = temp

    # Calculate score
    score = calculateLeadScore(lead)

    return {
        "score": score,
        "temperature": temp.capitalize(),
        "intentSignal": intent_signal or "Discovered Lead"
    }
