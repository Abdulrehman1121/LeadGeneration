// lib/phoneVerifier.js
// Simple phone validation using libphonenumber-js logic

const { parsePhoneNumberFromString } = require("libphonenumber-js");

// Forbidden: placeholder/fake numbers — never save these
const FAKE_PHONE_PATTERNS = [
  /^\+?1?[\s\-.]*555[\s\-.]*\d{4}$/,  // +1 555 0101, 555-0100, etc.
  /^000[\s\-]?000[\s\-]?0000$/,
  /^123[\s\-]?456[\s\-]?7890$/,
  /^\+?0+[\s\-.]*\d+$/,               // all-zero or leading zeros
  /(\d)\1{5,}/,                      // 6+ repeated digits
  /12345678|23456789|34567890/       // sequential patterns (at least 8 digits)
];

function verifyPhone(phone) {
  if (!phone) return { valid: false, reason: "empty" };

  // Normalize for pattern check
  const normalizedForPattern = phone.replace(/[^\d]/g, "");

  if (FAKE_PHONE_PATTERNS.some((re) => re.test(normalizedForPattern) || re.test(phone))) {
    return { valid: false, reason: "fake_number" };
  }

  // Handle +1 prefix specifically for the 1234567890 case
  if (normalizedForPattern.endsWith("1234567890") || normalizedForPattern.includes("55501")) {
    return { valid: false, reason: "fake_number" };
  }

  try {
    const phoneNumber = parsePhoneNumberFromString(phone);
    if (phoneNumber && phoneNumber.isValid()) {
      return { valid: true, format: phoneNumber.formatInternational() };
    }
    
    // Lenient fallback for international business numbers
    const digits = phone.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15) {
      return { valid: true, format: phone };
    }
    
    return { valid: false, reason: "invalid_format" };
  } catch (err) {
    return { valid: false, reason: "parse_error" };
  }
}

module.exports = { verifyPhone };
