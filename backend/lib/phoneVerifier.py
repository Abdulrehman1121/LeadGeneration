# lib/phoneVerifier.py
# Simple phone validation using phonenumbers logic

import re
import phonenumbers

# Forbidden: placeholder/fake numbers — never save these
FAKE_PHONE_PATTERNS = [
    re.compile(r"^\+?1?[\s\-.]*555[\s\-.]*\d{4}$"),  # +1 555 0101, 555-0100, etc.
    re.compile(r"^000[\s\-]?000[\s\-]?0000$"),
    re.compile(r"^123[\s\-]?456[\s\-]?7890$"),
    re.compile(r"^\+?0+[\s\-.]*\d+$"),               # all-zero or leading zeros
    re.compile(r"(\d)\1{5,}"),                      # 6+ repeated digits
    re.compile(r"12345678|23456789|34567890")       # sequential patterns (at least 8 digits)
]

def verifyPhone(phone):
    if not phone:
        return {"valid": False, "reason": "empty"}

    # Normalize for pattern check
    normalized_for_pattern = re.sub(r"[^\d]", "", phone)

    if any(re_pat.search(normalized_for_pattern) or re_pat.search(phone) for re_pat in FAKE_PHONE_PATTERNS):
        return {"valid": False, "reason": "fake_number"}

    # Handle +1 prefix specifically for the 1234567890 case
    if normalized_for_pattern.endswith("1234567890") or "55501" in normalized_for_pattern:
        return {"valid": False, "reason": "fake_number"}

    try:
        # Try parsing using phonenumbers
        # Since we might not have a region, we'll try to parse as international number (starts with +)
        # or parse and check validity.
        parsed_number = None
        
        # If it doesn't start with +, let's try parsing it. If parse fails or is invalid, we will do lenient fallback.
        try:
            # We can try to parse with a default region like US, or assume it has country code if it has a +
            default_region = None
            if not phone.startswith("+"):
                # If it starts with 1 (USA), try parsing as US
                if phone.startswith("1") and len(phone) >= 10:
                    default_region = "US"
                else:
                    # Let's try parsing without region
                    default_region = "US" # Fallback region
            
            parsed_number = phonenumbers.parse(phone, default_region)
        except Exception:
            pass

        if parsed_number and phonenumbers.is_valid_number(parsed_number):
            formatted = phonenumbers.format_number(parsed_number, phonenumbers.PhoneNumberFormat.INTERNATIONAL)
            return {"valid": True, "format": formatted}

        # Lenient fallback for international business numbers
        digits = re.sub(r"\D", "", phone)
        if len(digits) >= 7 and len(digits) <= 15:
            return {"valid": True, "format": phone}

        return {"valid": False, "reason": "invalid_format"}
    except Exception:
        return {"valid": False, "reason": "parse_error"}
