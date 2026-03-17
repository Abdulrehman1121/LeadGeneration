// lib/emailVerifier.js
// Multi-layer email verification: syntax → MX → SMTP → disposable check

const dns = require("dns").promises;
const net = require("net");

// Generic/role emails to block
const BLOCKED_PREFIXES = [
  "info", "contact", "admin", "support", "help", "sales",
  "marketing", "hello", "mail", "office", "team", "noreply",
  "no-reply", "webmaster", "postmaster", "abuse", "hr", "jobs",
  "careers", "billing", "accounts", "reception", "enquiries",
];

// Known disposable email domains
const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com", "guerrillamail.com", "tempmail.com", "throwaway.email",
  "yopmail.com", "10minutemail.com", "sharklasers.com", "guerrillamailblock.com",
  "grr.la", "guerrillamail.info", "spam4.me", "trashmail.com", "dispostable.com",
  "mailnull.com", "spamgourmet.com", "fakeinbox.com", "maildrop.cc",
]);

// Forbidden: placeholder/fake emails — never save these
const FAKE_EMAIL_DOMAINS = new Set([
  "example.com", "example.org", "example.net", "test.com", "test.org",
  "placeholder.com", "domain.com", "email.com", "mail.com", "sample.com",
  "fake.com", "dummy.com", "none.com", "invalid.com", "noemail.com",
]);
const EMAIL_REGEX = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;

async function verifyEmail(email) {
  if (!email) return { valid: false, reason: "empty" };

  email = email.trim().toLowerCase();

  // 1. Syntax check
  if (!EMAIL_REGEX.test(email)) {
    return { valid: false, reason: "invalid_syntax" };
  }

  const [localPart, domain] = email.split("@");

  // 2. Block fake/placeholder emails (zero fake leads)
  if (FAKE_EMAIL_DOMAINS.has(domain)) {
    return { valid: false, reason: "fake_domain" };
  }
  if (domain.startsWith("example.") || domain.startsWith("test.")) {
    return { valid: false, reason: "fake_domain" };
  }

  const FAKE_PATTERNS = [ /test@/, /example\.com/, /noreply@/, /placeholder/ ];
  if (FAKE_PATTERNS.some(p => p.test(email))) {
    return { valid: false, reason: "fake_pattern" };
  }

  // 3. Block generic prefixes
  /* 
  if (BLOCKED_PREFIXES.includes(localPart)) {
    return { valid: false, reason: "generic_email" };
  }
  */

  // 4. Disposable email check
  if (DISPOSABLE_DOMAINS.has(domain)) {
    return { valid: false, reason: "disposable" };
  }

  // 5. MX record check
  try {
    const mxRecords = await dns.resolveMx(domain);
    if (!mxRecords || mxRecords.length === 0) {
      return { valid: false, reason: "no_mx_record" };
    }

    // Sort by priority
    mxRecords.sort((a, b) => a.priority - b.priority);
    const mxHost = mxRecords[0].exchange;

    // 6. SMTP check (non-blocking, best effort)
    const smtpResult = await smtpVerify(email, mxHost);
    if (!smtpResult.valid) {
      // SMTP failure can be a soft fail (server doesn't support verification)
      // Accept if MX exists but SMTP is blocked
      if (smtpResult.reason === "connection_refused" || smtpResult.reason === "timeout") {
        return { valid: true, reason: "mx_only", mxVerified: true };
      }
      return { valid: false, reason: smtpResult.reason };
    }

    return { valid: true, reason: "full_verification", mxVerified: true, smtpVerified: true };

  } catch (err) {
    if (err.code === "ENOTFOUND" || err.code === "ENODATA") {
      return { valid: false, reason: "domain_not_found" };
    }
    // DNS timeout — give benefit of doubt if syntax is valid
    return { valid: false, reason: "dns_error" };
  }
}

async function smtpVerify(email, mxHost, timeout = 5000) {
  let socket;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (socket) socket.destroy();
      resolve({ valid: false, reason: "timeout" });
    }, timeout);
    try {
      socket = net.createConnection(25, mxHost);
    } catch {
      clearTimeout(timer);
      return resolve({ valid: false, reason: "connection_refused" });
    }

    let step = 0;
    let buffer = "";

    socket.on("data", (data) => {
      buffer += data.toString();
      if (buffer.includes("\n")) {
        const line = buffer.trim();
        buffer = "";

        if (step === 0 && line.startsWith("220")) {
          socket.write(`HELO leadforge.local\r\n`);
          step = 1;
        } else if (step === 1 && line.startsWith("250")) {
          socket.write(`MAIL FROM:<verify@leadforge.local>\r\n`);
          step = 2;
        } else if (step === 2 && line.startsWith("250")) {
          socket.write(`RCPT TO:<${email}>\r\n`);
          step = 3;
        } else if (step === 3) {
          clearTimeout(timer);
          socket.write("QUIT\r\n");
          socket.destroy();
          if (line.startsWith("250") || line.startsWith("251")) {
            resolve({ valid: true });
          } else if (line.startsWith("550") || line.startsWith("551") || line.startsWith("553")) {
            resolve({ valid: false, reason: "mailbox_not_found" });
          } else {
            // 4xx or other — server is catch-all or greylisting
            resolve({ valid: true, reason: "server_accept_all" });
          }
        }
      }
    });

    socket.on("error", () => {
      clearTimeout(timer);
      resolve({ valid: false, reason: "connection_refused" });
    });

    socket.on("close", () => {
      clearTimeout(timer);
    });
  });
}

module.exports = { verifyEmail };
