# lib/leadQualityFilter.py
# Lead Intelligence: reject job postings, freelancer requests, non–decision-makers.
# Hot leads = business owners/founders/decision makers who need a service, NOT job posts or help-seekers.
import re

# Job posting / hiring patterns (reject: these are employers posting roles, not clients)
JOB_POST_PATTERNS = [
    re.compile(r"^hiring\s+", re.IGNORECASE),
    re.compile(r"^we('re|\s+are)\s+hiring", re.IGNORECASE),
    re.compile(r"^looking\s+for\s+(a\s+)?(web\s+)?developer", re.IGNORECASE),
    re.compile(r"^looking\s+for\s+(a\s+)?(seo\s+)?expert", re.IGNORECASE),
    re.compile(r"^looking\s+for\s+marketing\s+intern", re.IGNORECASE),
    re.compile(r"^need\s+(seo|web|mobile|marketing)\s+expert", re.IGNORECASE),
    re.compile(r"^need\s+(a\s+)?(web\s+)?developer", re.IGNORECASE),
    re.compile(r"^need\s+marketing\s+intern", re.IGNORECASE),
    re.compile(r"open\s+position", re.IGNORECASE),
    re.compile(r"position\s+available", re.IGNORECASE),
    re.compile(r"developer\s+wanted", re.IGNORECASE),
    re.compile(r"designer\s+wanted", re.IGNORECASE),
    re.compile(r"intern\s+wanted", re.IGNORECASE),
    re.compile(r"join\s+our\s+team", re.IGNORECASE),
    re.compile(r"now\s+hiring", re.IGNORECASE),
    re.compile(r"job\s+posting", re.IGNORECASE),
    re.compile(r"we\s+are\s+recruiting", re.IGNORECASE),
    re.compile(r"careers?\s*:", re.IGNORECASE),
    re.compile(r"hiring\s+manager", re.IGNORECASE),
    re.compile(r"looking\s+to\s+hire", re.IGNORECASE),
    re.compile(r"\[hiring\]", re.IGNORECASE),
    re.compile(r"\[job\]", re.IGNORECASE),
    re.compile(r"hiring\s+web\s+developer", re.IGNORECASE),
    re.compile(r"need\s+seo\s+expert", re.IGNORECASE),
    re.compile(r"looking\s+for\s+marketing\s+intern", re.IGNORECASE),
    re.compile(r"intern\s+position", re.IGNORECASE),
    re.compile(r"junior\s+developer\s+position", re.IGNORECASE),
    re.compile(r"looking\s+for\s+(a\s+)?job", re.IGNORECASE),
    re.compile(r"need\s+internship", re.IGNORECASE),
    re.compile(r"open\s+to\s+work", re.IGNORECASE),
    re.compile(r"entry\s+level", re.IGNORECASE),
    re.compile(r"junior\s+position", re.IGNORECASE),
    re.compile(r"hiring\s+developer", re.IGNORECASE),
]

# Freelancer / help-seeker patterns (reject: not decision-makers seeking agency)
FREELANCER_HELP_PATTERNS = [
    re.compile(r"for\s+hire", re.IGNORECASE),
    re.compile(r"available\s+for\s+work", re.IGNORECASE),
    re.compile(r"hire\s+me", re.IGNORECASE),
    re.compile(r"i\s+can\s+(build|design|develop)", re.IGNORECASE),
    re.compile(r"i\s+offer\s+", re.IGNORECASE),
    re.compile(r"looking\s+for\s+advice", re.IGNORECASE),
    re.compile(r"need\s+help\s+with\s+my\s+(homework|assignment)", re.IGNORECASE),
    re.compile(r"student\s+(looking|here)", re.IGNORECASE),
    re.compile(r"i'm\s+a\s+student", re.IGNORECASE),
    re.compile(r"junior\s+developer\s+looking", re.IGNORECASE),
    re.compile(r"portfolio\s+review", re.IGNORECASE),
    re.compile(r"rate\s+my\s+", re.IGNORECASE),
    re.compile(r"feedback\s+on\s+my", re.IGNORECASE),
    re.compile(r"showoff\s+saturday", re.IGNORECASE),
    re.compile(r"\[for\s+hire\]", re.IGNORECASE),
    re.compile(r"available\s+now\s+for", re.IGNORECASE),
    re.compile(r"freelancer\s+available", re.IGNORECASE),
    re.compile(r"student\s+project", re.IGNORECASE),
]

# Roles we REJECT (job posters, interns, recruiters — not decision-makers)
REJECTED_ROLES = {
    "intern", "internship", "junior developer", "junior designer", "hr", "hr recruiter",
    "recruiter", "hiring manager", "job poster", "talent acquisition",
    "student", "freelancer", "contractor", "gig worker", "volunteer",
    "entry level", "graduate", "trainee", "apprentice",
}

# Decision-maker roles we PRIORITIZE (used in scoring; not rejection)
DECISION_MAKER_ROLES = {
    "founder", "co-founder", "ceo", "owner", "director", "managing director",
    "head of marketing", "cto", "cmo", "cfo", "coo", "product manager",
    "vp", "vice president", "partner", "principal", "chief",
}

# Person name: must look like "First Last" or "First M. Last", not a company or placeholder
NOT_PERSON_PATTERNS = [
    re.compile(r"^(company|business|startup|agency|team|admin|user|unknown|n\/?a)$", re.IGNORECASE),
    re.compile(r"^(the|a|an)\s+", re.IGNORECASE),
    re.compile(r"^(inc|llc|ltd|corp|co\.?|company)$", re.IGNORECASE),
    re.compile(r"@"),           # email
    re.compile(r"^\d+$"),       # only digits
    re.compile(r"^.{0,2}$"),    # too short
    re.compile(r"^.{51,}$"),    # too long (likely company name)
    re.compile(r"\b(restaurant|dental|law\s+firm|clinic|shop|store)\b", re.IGNORECASE),  # company type as name
]

ACCEPT_INTENT_PATTERNS = [
    re.compile(r"launched\s+startup", re.IGNORECASE),
    re.compile(r"scaling\s+our\s+company", re.IGNORECASE),
    re.compile(r"website\s+is\s+outdated", re.IGNORECASE),
    re.compile(r"we\s+need\s+a\s+developer", re.IGNORECASE),
    re.compile(r"building\s+a\s+product", re.IGNORECASE),
    re.compile(r"looking\s+for\s+(an\s+)?agency", re.IGNORECASE),
    re.compile(r"need\s+marketing\s+help", re.IGNORECASE),
    re.compile(r"growing\s+our\s+business", re.IGNORECASE),
    re.compile(r"looking\s+for\s+saas\s+tool", re.IGNORECASE),
    re.compile(r"just\s+raised\s+funding", re.IGNORECASE),
]

def checkJobPostOrFreelancer(intent_signal, title, full_text):
    combined = " ".join(filter(None, [intent_signal, title, full_text]))

    # Accept these even if they match job patterns partially
    for pattern in ACCEPT_INTENT_PATTERNS:
        if pattern.search(combined):
            return {"reject": False}

    for pattern in JOB_POST_PATTERNS:
        if pattern.search(combined):
            return {"reject": True, "reason": "job_posting"}

    for pattern in FREELANCER_HELP_PATTERNS:
        if pattern.search(combined):
            return {"reject": True, "reason": "freelancer_or_help_request"}

    return {"reject": False}

def isRejectedRole(role_or_title):
    if not role_or_title or not isinstance(role_or_title, str):
        return False
    normalized = role_or_title.lower().strip()
    if not normalized:
        return False
    for rejected in REJECTED_ROLES:
        if rejected in normalized:
            return True
    return False

def isGenericCompanyName(name):
    if not name or not isinstance(name, str):
        return True
    lower = name.lower().strip()
    generic = ["unknown", "business", "company", "n/a", "none", "local business", "my startup"]
    return lower in generic or len(lower) < 2

def isDecisionMakerRole(role_or_title):
    if not role_or_title or not isinstance(role_or_title, str):
        return False
    normalized = role_or_title.lower().strip()
    for dm in DECISION_MAKER_ROLES:
        if dm in normalized:
            return True
    return False

def hasValidPersonName(name):
    if not name or not isinstance(name, str):
        return False
    trimmed = name.strip()
    if len(trimmed) < 3 or len(trimmed) > 50:
        return False

    lower = trimmed.lower()
    for pattern in NOT_PERSON_PATTERNS:
        if pattern.search(trimmed) or pattern.search(lower):
            return False

    # Require at least two "words" (First Last or First M. Last)
    words = [w for w in trimmed.split() if w]
    if len(words) < 2:
        return False

    # First and last should not be all caps acronyms (e.g. "CEO CFO")
    first_word = words[0]
    if len(first_word) <= 3 and first_word == first_word.upper():
        return False

    return True

def validateLeadQuality(lead, lead_type):
    # Backward compatibility: extract fields from dict
    intent = lead.get("intentSignal") or lead.get("intent_signal") or ""
    title = lead.get("companyName") or lead.get("company_name") or ""
    industry = lead.get("industry") or ""
    contact_person = lead.get("contactPerson") or lead.get("contact_person") or ""

    text = " ".join(filter(None, [intent, industry, contact_person]))

    job_check = checkJobPostOrFreelancer(intent, title, text)
    if job_check["reject"]:
        return {"reject": True, "reason": job_check["reason"]}

    role = lead.get("role") or industry or ""
    if isRejectedRole(role):
        return {"reject": True, "reason": "rejected_role"}

    if isGenericCompanyName(title):
        return {"reject": True, "reason": "generic_company_name"}

    if lead_type == "hot":
        # For hot leads, validate name if it exists and is not default "Business Owner"
        if contact_person and contact_person != "Business Owner":
            if not hasValidPersonName(contact_person):
                return {"reject": True, "reason": "invalid_person_name"}
        return {"reject": False}

    # Cold leads: mandatory name validation
    if not contact_person or contact_person == "Business Owner":
        return {"reject": True, "reason": "missing_contact_person"}

    if not hasValidPersonName(contact_person):
        return {"reject": True, "reason": "invalid_person_name"}

    return {"reject": False}
