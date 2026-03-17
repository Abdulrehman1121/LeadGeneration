# LeadForge — AI B2B Lead Generation SaaS

> Real verified B2B leads from LinkedIn, Reddit, Google Maps, Product Hunt, Indeed & more.
> Zero fake data. Zero placeholders. Every lead verified before saving.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    LEADFORGE SYSTEM                     │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Frontend (React + Vite)          :3000                 │
│  ├── Dashboard (stats, charts)                          │
│  ├── Campaign Wizard (4-step)                           │
│  └── Lead Table (search/filter/export)                  │
│                                                         │
│  Backend (Node.js + Express)      :4000                 │
│  ├── /api/leads  — CRUD + CSV/Excel export              │
│  └── /api/jobs   — Campaign management                  │
│                                                         │
│  Worker (Bull Queue + Redis)                            │
│  └── Scraping orchestrator                              │
│      ├── Reddit scraper                                 │
│      ├── Google Maps scraper                            │
│      ├── Product Hunt scraper                           │
│      ├── Indeed scraper                                 │
│      ├── Crunchbase scraper                             │
│      └── Yelp scraper                                   │
│                                                         │
│  Verification Pipeline                                  │
│  ├── Email: Syntax → MX → SMTP → Disposable check      │
│  ├── Phone: libphonenumber-js international validation  │
│  └── Source Link: Required — no link = no lead         │
│                                                         │
│  Database (PostgreSQL)                                  │
│  ├── leads table (with unique source_link + email)      │
│  └── jobs table (campaign tracking + live log)         │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

---

## Anti-Fake Data Policy (Hardcoded)

The system enforces these rules at save time:

| Condition | Action |
|---|---|
| No source link | ❌ Discard |
| Email fails syntax | ❌ Discard |
| Email is generic (info@, contact@, admin@…) | ❌ Discard |
| Email fails MX check | ❌ Discard |
| Email is disposable | ❌ Discard |
| Phone fails validation (555, invalid format) | ❌ Discard |
| Duplicate source_link + email | ❌ Skip (DB constraint) |

**Zero fake data will ever be saved.**

---

## Lead Intelligence (Quality Filter)

LeadForge only saves **real potential clients** — business owners, founders, or decision-makers who may need your services. The following are **discarded** before save:

| Type | Examples |
|------|----------|
| Job postings | "Hiring Web Developer", "Need SEO Expert", "Looking for Marketing Intern" |
| Freelancer / help requests | "For hire", "Available for work", "Looking for advice", "Student" |
| Rejected roles | Intern, Junior Developer, HR Recruiter, Hiring Manager, Job Poster |

**Mandatory for every lead:** Full Name (proper person name), Company Name, Email, Phone. If the source has no person name, contact discovery tries schema/team pages and (for cold) email-derived names (e.g. `john.smith@company.com` → "John Smith"). If a valid person name cannot be found, the lead is discarded.

**Scoring:** Decision maker +30, Verified email +20, Verified phone +20, Company website +10, Growth signals +10. **70+ = Hot**, 40–69 = Warm, **0–39 = Reject**. Hot campaigns save only 70+ leads; all campaigns reject leads below 40.

---

## Hot Lead Engine v2.0 — Per-Platform Quota

For **Hot** campaigns only:

- Each selected platform runs its **own independent** scraping job.
- Each platform attempts to return up to **10 verified leads** (configurable via `PER_PLATFORM_QUOTA`, default 10).
- **Example:** User selects LinkedIn, Twitter, Reddit → LinkedIn up to 10, Twitter up to 10, Reddit up to 10 → **total up to 30**.
- If a platform finds fewer than 10 verified leads, only verified leads are returned; no padding with fake or incomplete data.
- The job log records a **per-platform summary** after each platform: `[Platform] verified=X discarded=Y | reasons: ...`
- Cold campaigns are unchanged: one shared target count across platforms.

---

## Quick Start

### Option A — Docker (Recommended)

```bash
git clone <repo>
cd LeadGenSaaS
docker-compose up -d
```

Access at:
- Frontend: http://localhost:3000
- Backend API: http://localhost:4000/api/health

### Option B — Manual

**Prerequisites:**
- Node.js 18+
- PostgreSQL 14+
- Redis 6+

**Backend:**
```bash
cd backend
cp .env.example .env
# Edit .env with your DB/Redis credentials
npm install
npx playwright install chromium
node server.js
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

---

## Scraping Platform Coverage

| Platform | Lead Type | Method |
|---|---|---|
| Reddit | Hot | JSON API (no auth) |
| Google Maps | Cold/Hot | Playwright |
| Product Hunt | Hot | Playwright |
| Indeed | Hot | Playwright |
| Crunchbase | Hot | Playwright |
| Yelp | Cold | Playwright |

All scrapers:
- Use real Chromium browser via Playwright
- Rotate user agents
- Add human-like delays
- Scroll for dynamic content
- Handle pagination

---

## Lead Scoring Model

| Signal | Points |
|---|---|
| Direct service request detected | +35 |
| Job posting detected | +30 |
| Buying intent phrase | +20 |
| Startup/funding signal | +25 |
| Decision maker found | +20 |
| Email verified | +10 |
| Phone available | +5 |
| Website present | +5 |
| LinkedIn present | +5 |

**Score → Temperature:**
- 70–100 → 🔥 Hot
- 40–69 → 🌡 Warm
- 0–39 → ❄ Cold

---

## Contact Discovery

For each company found, the system:

1. Navigates to their website (real browser)
2. Crawls: `/`, `/contact`, `/about`, `/team`
3. Extracts emails via regex
4. Extracts phones via regex
5. Extracts LinkedIn via pattern match
6. Extracts person names via Schema.org markup
7. Filters generic email prefixes
8. Runs full email verification pipeline

---

## API Reference

### GET /api/leads
Returns all verified leads + stats.

### POST /api/jobs
Start a new campaign.
```json
{
  "leadType": "hot",
  "serviceType": "website-dev",
  "platforms": ["reddit", "google-maps", "product-hunt"],
  "targetCount": 50
}
```

### GET /api/jobs
List all campaigns with status.

### GET /api/leads/export/excel
Download all leads as Excel file.

---

## Database Schema

```sql
leads (
  id UUID PRIMARY KEY,
  company_name TEXT NOT NULL,
  contact_person TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  website TEXT,
  linkedin TEXT,
  location TEXT,
  industry TEXT,
  score INTEGER,
  temperature TEXT,  -- Hot | Warm | Cold
  intent_signal TEXT,
  source_platform TEXT NOT NULL,
  source_link TEXT NOT NULL,  -- Required, never null
  email_verified BOOLEAN,
  phone_verified BOOLEAN,
  job_id UUID,
  created_at TIMESTAMP
)

jobs (
  id UUID PRIMARY KEY,
  lead_type TEXT,
  service_type TEXT,
  platforms TEXT[],
  target_count INTEGER,
  leads_found INTEGER,
  status TEXT,   -- queued | running | done | failed
  log TEXT[],    -- Live scraping log
  created_at TIMESTAMP,
  finished_at TIMESTAMP
)
```

---

## Extending with More Scrapers

Create a new file in `backend/scrapers/`:

```js
// scrapers/myplatform.js
async function scrapeMyPlatform(page, { serviceType, leadType }) {
  const leads = [];
  // Use real Playwright browser (page is already open)
  await page.goto("https://platform.com/...", { waitUntil: "networkidle" });
  // Extract companies...
  // MUST include sourceLink for each lead
  return leads; // Return raw candidates (no fake data)
}
module.exports = { scrapeMyPlatform };
```

Then register in `workers/scraper.js`:
```js
const { scrapeMyPlatform } = require("../scrapers/myplatform");
const SCRAPERS = { ..., "myplatform": scrapeMyPlatform };
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, CSS Variables |
| Backend | Node.js, Express |
| Scraping | Playwright (Chromium) |
| Queue | Bull + Redis |
| Database | PostgreSQL |
| Email Verification | DNS/MX + SMTP |
| Phone Validation | libphonenumber-js |
| Export | ExcelJS |
| Deployment | Docker Compose |
