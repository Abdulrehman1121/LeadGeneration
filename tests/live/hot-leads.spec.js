require('dotenv').config()
const { test, expect } = require("@playwright/test")
const { Client } = require("pg")

let db
let jobId

test.beforeAll(async () => {
  db = new Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
})

test.afterAll(async () => {
  if (db) await db.end()
})

test.describe("HOT LEAD LIVE GENERATION", () => {

  test("STEP 1 — Load LeadForge dashboard", async ({ page }) => {
    await page.goto("http://localhost:3000", {
      waitUntil: "domcontentloaded",
      timeout: 30000
    })

    const title = await page.title()
    console.log(`✅ Dashboard loaded: ${title}`)
    expect(title.toLowerCase()).toMatch(/leadforge|lead/i)
    await page.screenshot({ path: "tests/screenshots/01-hot-dashboard.png" })
  })

  test("STEP 2 — Open New Campaign", async ({ page }) => {
    await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" })
    await page.locator("button:has-text('New Campaign')").first().click()
    await page.waitForTimeout(1000)
    console.log("✅ Campaign creation form opened")
  })

  test("STEP 3 — Select Hot Lead type", async ({ page }) => {
    await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" })
    await page.locator("button:has-text('New Campaign')").first().click()
    await page.waitForTimeout(1000)
    await page.locator("button:has-text('Hot Leads')").first().click()
    console.log("✅ Hot Lead type selected")
  })

  test("STEP 4 — Select services and platforms", async ({ page }) => {
    await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" })
    await page.locator("button:has-text('New Campaign')").first().click()
    await page.waitForTimeout(1000)
    await page.locator("button:has-text('Hot Leads')").first().click()
    await page.waitForTimeout(500)

    for (const label of ["Website Development", "SEO", "Digital Marketing"]) {
      const el = page.locator(`button:has-text('${label}')`).first()
      if (await el.isVisible()) {
        await el.click()
        await page.waitForTimeout(200)
      }
    }

    for (const label of ["LinkedIn", "Twitter", "Reddit"]) {
      const el = page.locator(`button:has-text('${label}')`).first()
      if (await el.isVisible()) {
        await el.click()
        await page.waitForTimeout(200)
      }
    }
    console.log("✅ Services and platforms selected")
  })

  test("STEP 5 — Launch campaign", async ({ page }) => {
    await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" })
    await page.locator("button:has-text('New Campaign')").first().click()
    await page.waitForTimeout(1000)
    await page.locator("button:has-text('Hot Leads')").first().click()
    await page.waitForTimeout(500)

    for (const label of ["Website Development", "SEO", "Digital Marketing"]) {
      await page.locator(`button:has-text('${label}')`).first().click().catch(() => {})
    }

    for (const label of ["LinkedIn", "Twitter", "Reddit"]) {
      await page.locator(`button:has-text('${label}')`).first().click().catch(() => {})
    }

    const launchBtn = page.locator("button:has-text('Launch')").first()
    await launchBtn.click()
    console.log("✅ Campaign launched")

    await page.waitForTimeout(3000)
    const url = page.url()
    const urlMatch = url.match(/jobs?\/([a-zA-Z0-9\-_]+)/)
    if (urlMatch) jobId = urlMatch[1]
    
    if (!jobId) {
       const res = await db.query("SELECT id FROM jobs WHERE lead_type = 'hot' ORDER BY created_at DESC LIMIT 1")
       jobId = res.rows[0]?.id
       console.log(`✅ Using job ID from DB: ${jobId}`)
    }
  })

  test("STEP 6 — Wait for campaign to complete", async () => {
    if (!jobId) {
       const res = await db.query("SELECT id FROM jobs WHERE lead_type = 'hot' ORDER BY created_at DESC LIMIT 1")
       jobId = res.rows[0]?.id
    }
    expect(jobId).toBeDefined()

    const maxWait = 10 * 60 * 1000
    const pollInterval = 15000
    const start = Date.now()
    console.log(`⏳ Monitoring job ${jobId}...`)

    let completed = false
    while (Date.now() - start < maxWait) {
      await new Promise(r => setTimeout(r, pollInterval))
      const res = await db.query("SELECT status FROM jobs WHERE id = $1", [jobId])
      const status = res.rows[0]?.status
      console.log(`   [${Math.round((Date.now()-start)/1000)}s] Status: ${status}`)
      if (status === "complete" || status === "completed" || status === "done") {
        completed = true
        break
      }
    }
    expect(completed).toBe(true)
  }, 700000)

  test("STEP 7 — Verify 10 leads", async () => {
    const res = await db.query("SELECT COUNT(*) FROM leads WHERE job_id = $1", [jobId])
    const count = parseInt(res.rows[0].count)
    console.log(`✅ Total leads found: ${count}`)
    expect(count).toBeGreaterThanOrEqual(10)
  })

  test("STEP 8 — Spot check", async () => {
    const res = await db.query(`
      SELECT contact_person as full_name, company_name as company, contact_email as email, contact_phone as phone
      FROM leads WHERE job_id = $1 LIMIT 5
    `, [jobId])
    
    res.rows.forEach((lead, i) => {
      console.log(`Lead ${i+1}: ${lead.full_name} @ ${lead.company}`)
      expect(lead.email).toBeTruthy()
      expect(lead.email).not.toMatch(/example|test/i)
    })
  })
})
