# LeadForge — Manual & Automated Testing Guide

This document describes how to manually test every feature of LeadForge and what was hardened for production.

---

## Pre-requisites

- **Restart backend** after pulling the latest code so that fake-data blocklists and validation fixes are active.
- **Backend**: Node 18+, PostgreSQL, Redis. From repo root:
  ```bash
  cd backend && npm install && npx playwright install chromium
  # Set DATABASE_URL and REDIS_HOST (or use .env). Then:
  node server.js
  ```
- **Frontend**: `cd frontend && npm install && npm run dev` (serves on port 3000 or 3001 if 3000 is busy)
- **Browser**: Use Chrome/Edge for manual testing. For automated UI tests, use the Playwright script below.

---

## 1. API Sanity Checks (no browser)

```powershell
# Health
Invoke-RestMethod -Uri "http://localhost:4000/api/health"

# List leads (should return { leads: [], stats: {...} })
Invoke-RestMethod -Uri "http://localhost:4000/api/leads"

# List jobs
Invoke-RestMethod -Uri "http://localhost:4000/api/jobs"

# Create a Cold campaign (niche + location required)
$body = @{
  leadType = "cold"
  serviceType = "website-dev"
  platforms = @("google-maps")
  targetCount = 5
  niche = "Restaurants"
  location = "United States"
} | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:4000/api/jobs" -Method Post -Body $body -ContentType "application/json"

# Create a Hot campaign
$bodyHot = @{
  leadType = "hot"
  serviceType = "website-dev"
  platforms = @("reddit", "google-maps")
  targetCount = 10
} | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:4000/api/jobs" -Method Post -Body $bodyHot -ContentType "application/json"
```

After creating a job, poll `GET /api/jobs` (or `GET /api/jobs/:id`) to see `status` and `log`. When `status` is `done`, check `GET /api/leads` for new leads.

---

## 2. Manual Browser Testing Checklist

### Dashboard
- [ ] Open `http://localhost:3000` (or 3001). Page title is "LeadForge | AI B2B Lead Gen".
- [ ] Dashboard shows stats (total, hot, warm, cold, verified), recent leads, recent campaigns.
- [ ] "New Campaign" opens the wizard.

### Campaign creation (Cold)
- [ ] Click **Cold Leads**. Service selector and **Niche** / **Location** appear.
- [ ] Enter Niche: e.g. `Restaurants`. Location: e.g. `United States`. Service: Website Development.
- [ ] Platforms: Cold defaults to Google Maps; ensure it’s selected. Lead count e.g. 25.
- [ ] Click **Launch Cold Campaign**. You are redirected to Leads view; a job appears as running/queued.
- [ ] Wait for job to complete (status `done`). In the job log you should see: Scraping google-maps, found X raw candidates, and either "Saved" or "Discarded" lines.

### Campaign creation (Hot)
- [ ] Click **Hot Leads**. Select Service (e.g. Website Development), then platforms (e.g. LinkedIn, Reddit, Twitter), count 25.
- [ ] Launch. Verify job runs and log shows scraping per platform.

### Lead quality (no fakes)
- [ ] Open **Leads** table. Every row must have: Company Name, Email, Phone, Source Link.
- [ ] No placeholder data: no `test@test.com`, `contact@example.com`, `+1 555 0101`, or "Company Example".
- [ ] Source links open correctly (Google Maps place, Reddit post, etc.).
- [ ] Email and phone columns show verified state where applicable.

### Export
- [ ] **CSV**: Click "⬇ CSV". File downloads; open in Excel/Sheets. Columns match table (Company, Contact, Email, Phone, Website, LinkedIn, Location, Score, Temperature, Intent, Platform, Source Link).
- [ ] **Excel**: Click "⬇ Excel". Same data as Excel file.
- **Google Sheets**: Not implemented; export CSV then import into Google Sheets if needed.

### Filters and sort
- [ ] Search by company name, email, industry, location.
- [ ] Filter by Temperature (Hot/Warm/Cold) and Platform.
- [ ] Sort by Score, Company, Newest.

---

## 3. What Was Hardened (Code Changes)

- **Fake data blocklist**
  - **Email**: Domains like `example.com`, `test.com`, `placeholder.com` are rejected in `lib/emailVerifier.js` (reason `fake_domain`). Disposable and generic prefixes (info@, contact@, etc.) remain blocked.
  - **Phone**: Patterns for 555, 000-000-0000, 123-456-7890, etc. are rejected in `lib/phoneVerifier.js` (reason `fake_number`).
  - **Company name**: Strings like "example company", "test company", "placeholder" are discarded in `workers/scraper.js`.
  - **Contact extractor**: Filters out example/test/placeholder domains when extracting emails from websites.

- **Validation**
  - Every saved lead must have both **valid email** and **valid phone**. If either is missing, the lead is discarded.
  - Cold leads with generic emails (info@, contact@, support@, etc.) are discarded.
  - Hot leads must have at least company/person name and must score as **Hot** (score ≥ 70); otherwise discarded.

- **Lead scoring (production model)**
  - **Direct service request** → +35  
  - **Job posting detected** → +30  
  - **Decision maker identified** → +20  
  - **Verified email** → +10  
  - **Business growth signal** → +5  
  - **Temperature**: 70+ = Hot, 40–69 = Warm, 0–39 = Cold.

- **Scraper**
  - Worker sets `enriched.sourcePlatform` from the platform key when a scraper doesn’t set it, so scoring and UI show the correct platform.

- **Contact discovery**: `/footer` added to contact pages. **Queue/API**: Job handlers wrapped in try/catch; cold niche/location validated; lead search includes contact person and intent signal; platform filter case-insensitive.
- **Email verifier**: `smtpVerify` timeout checks `socket` exists before `socket.destroy()`.

---

## 4. Platform Coverage (from README / code)

| Platform     | Lead Type | Implemented | Notes |
|-------------|-----------|--------------|--------|
| Reddit      | Hot       | ✅           | JSON API; buyer keywords filter. |
| Google Maps | Cold/Hot  | ✅           | Playwright; niche + location for cold. |
| Product Hunt| Hot       | ✅           | Playwright. |
| Indeed      | Hot       | ✅           | Playwright; also used for RemoteOK, Wellfound, Glassdoor. |
| Yelp        | Cold      | ✅           | Playwright. |
| Crunchbase  | Hot       | ✅           | Playwright. |
| LinkedIn/Twitter/Facebook/IndieHackers | Hot | ✅ | Via `universalSocial` (Google search). |

Running a campaign with a given platform will either produce verified leads (after contact discovery and validation) or discard candidates; the job log explains discards (missing email/phone, failed verification, generic email, etc.).

---

## 5. Automated Browser Test (Playwright)

From repo root, with backend and frontend running:

```bash
cd backend
node tests/browser-flow.js
```

This script (if you add `tests/browser-flow.js`) can:
- Open the app at `http://localhost:3000`.
- Click Cold Leads, fill Niche/Location, launch a small campaign.
- Click Hot Leads, select service and platforms, launch.
- After a delay, open Leads and check that table has the expected columns and no obvious fake data.

Example minimal script structure (save as `backend/tests/browser-flow.js`):

```js
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  await page.goto('http://localhost:3000');
  await page.click('text=Cold Leads');
  await page.fill('input[placeholder*="Restaurants"]', 'Restaurants');
  await page.fill('input[placeholder*="United States"]', 'United States');
  await page.click('text=Website Development');
  await page.click('button:has-text("Launch")');
  await page.waitForTimeout(5000);
  await page.click('text=Leads');
  await page.waitForSelector('.leads-table');
  const rows = await page.$$('.leads-table tbody tr');
  console.log('Leads table rows:', rows.length);
  await browser.close();
})();
```

Adjust selectors to match your actual DOM (e.g. placeholders, button text).

---

## 6. Success Criteria (Summary)

- Cold campaigns use **niche + location** and run **Google Maps** (and any other selected cold platforms).
- Hot campaigns run **Reddit, LinkedIn/Twitter (universal), Indeed, etc.** and only **Hot**-scoring leads are saved.
- **No fake leads**: no example/test/placeholder emails, 555 phones, or fake company names.
- **Dashboard** shows real companies, correct links, and stats.
- **CSV/Excel** export matches dashboard data.
- If no real verified leads are found, the system returns **zero leads** for that run (no placeholders).
