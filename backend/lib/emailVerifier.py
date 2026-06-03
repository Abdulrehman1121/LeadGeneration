# lib/emailVerifier.py
# Multi-layer email verification: syntax → MX → SMTP → disposable check

import re
import socket
import dns.resolver

BLOCKED_PREFIXES = [
    "info", "contact", "admin", "support", "help", "sales",
    "marketing", "hello", "mail", "office", "team", "noreply",
    "no-reply", "webmaster", "postmaster", "abuse", "hr", "jobs",
    "careers", "billing", "accounts", "reception", "enquiries",
]

DISPOSABLE_DOMAINS = {
    "mailinator.com", "guerrillamail.com", "tempmail.com", "throwaway.email",
    "yopmail.com", "10minutemail.com", "sharklasers.com", "guerrillamailblock.com",
    "grr.la", "guerrillamail.info", "spam4.me", "trashmail.com", "dispostable.com",
    "mailnull.com", "spamgourmet.com", "fakeinbox.com", "maildrop.cc",
}

FAKE_EMAIL_DOMAINS = {
    "example.com", "example.org", "example.net", "test.com", "test.org",
    "placeholder.com", "domain.com", "email.com", "mail.com", "sample.com",
    "fake.com", "dummy.com", "none.com", "invalid.com", "noemail.com",
}

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
FAKE_PATTERNS = [re.compile(r"test@"), re.compile(r"example\.com"), re.compile(r"noreply@"), re.compile(r"placeholder")]

def verifyEmail(email):
    if not email:
        return {"valid": False, "reason": "empty"}

    email = email.strip().lower()

    # 1. Syntax check
    if not EMAIL_REGEX.match(email):
        return {"valid": False, "reason": "invalid_syntax"}

    parts = email.split("@")
    if len(parts) != 2:
        return {"valid": False, "reason": "invalid_syntax"}
    local_part, domain = parts

    # 2. Block fake/placeholder emails (zero fake leads)
    if domain in FAKE_EMAIL_DOMAINS:
        return {"valid": False, "reason": "fake_domain"}
    if domain.startswith("example.") or domain.startswith("test."):
        return {"valid": False, "reason": "fake_domain"}

    if any(p.search(email) for p in FAKE_PATTERNS):
        return {"valid": False, "reason": "fake_pattern"}

    # 3. Disposable email check
    if domain in DISPOSABLE_DOMAINS:
        return {"valid": False, "reason": "disposable"}

    # 4. MX record check
    try:
        try:
            answers = dns.resolver.resolve(domain, 'MX')
        except (dns.resolver.NoAnswer, dns.resolver.NXDOMAIN, dns.resolver.NoNameservers, dns.exception.Timeout):
            return {"valid": False, "reason": "no_mx_record"}

        if not answers:
            return {"valid": False, "reason": "no_mx_record"}

        # Sort by priority
        records = sorted([(r.preference, str(r.exchange)) for r in answers], key=lambda x: x[0])
        mx_host = records[0][1].rstrip('.')

        # 5. SMTP check (non-blocking, best effort)
        smtp_result = smtpVerify(email, mx_host)
        if not smtp_result["valid"]:
            # SMTP failure can be a soft fail (server doesn't support verification)
            # Accept if MX exists but SMTP is blocked
            if smtp_result["reason"] in ["connection_refused", "timeout"]:
                return {"valid": True, "reason": "mx_only", "mxVerified": True}
            return {"valid": False, "reason": smtp_result["reason"]}

        return {"valid": True, "reason": "full_verification", "mxVerified": True, "smtpVerified": True}

    except Exception as e:
        # Give benefit of the doubt on timeout / dns error if syntax is good
        return {"valid": False, "reason": "dns_error"}

def smtpVerify(email, mx_host, timeout=5):
    try:
        # Establish TCP connection to SMTP port 25
        socket.setdefaulttimeout(timeout)
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.connect((mx_host, 25))
        
        # SMTP conversation
        # Receive server greeting
        response = s.recv(1024).decode('utf-8', errors='ignore')
        if not response.startswith("220"):
            s.close()
            return {"valid": False, "reason": "connection_refused"}

        # HELO
        s.sendall(b"HELO leadforge.local\r\n")
        response = s.recv(1024).decode('utf-8', errors='ignore')
        if not response.startswith("250"):
            s.close()
            return {"valid": False, "reason": "connection_refused"}

        # MAIL FROM
        s.sendall(b"MAIL FROM:<verify@leadforge.local>\r\n")
        response = s.recv(1024).decode('utf-8', errors='ignore')
        if not response.startswith("250"):
            s.close()
            return {"valid": False, "reason": "connection_refused"}

        # RCPT TO
        s.sendall(f"RCPT TO:<{email}>\r\n".encode('utf-8'))
        response = s.recv(1024).decode('utf-8', errors='ignore')
        
        s.sendall(b"QUIT\r\n")
        s.close()

        if response.startswith("250") or response.startswith("251"):
            return {"valid": True}
        elif response.startswith("550") or response.startswith("551") or response.startswith("553"):
            return {"valid": False, "reason": "mailbox_not_found"}
        else:
            # 4xx or other — catch-all or greylisting
            return {"valid": True, "reason": "server_accept_all"}
            
    except (socket.timeout, socket.error):
        return {"valid": False, "reason": "timeout"}
    except Exception:
        return {"valid": False, "reason": "connection_refused"}
