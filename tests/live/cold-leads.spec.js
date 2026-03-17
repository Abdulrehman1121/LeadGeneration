require('dotenv').config()
const { test, expect } = require("@playwright/test")
const { Client } = require("pg")

let db
let coldJobId

test.beforeAll(async () => {
  db = new Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
})

test.afterAll(async () => {
  if (db) await db.end()
})

test.describe("COLD LEAD LIVE GENERATION", () => {

  test("STEP 1 — Launch cold campaign", async ({ page }) => {
    await page.goto("http://localhost:3000", { waitUntil: "domcontentloaded" })
    await page.locator("button:has-text('New Campaign')").first().click()
    await page.waitForTimeout(1000)
    
    // Select Cold
    await page.locator("button:has-text('Cold Leads')").first().click()
    await page.waitForTimeout(500)

    // Select services
    for (const label of ["Branding", "Social Media", "Website Development"]) {
      await page.locator(`button:has-text('${label}')`).first().click().catch(() => {})
    }

    // Set location
    const locInput = page.locator("input[placeholder*='Location'], input[name='location']").first()
    if (await locInput.isVisible()) {
      await locInput.fill("Dubai, UAE")
    }

    // Select platforms
    for (const label of ["Google Maps", "Yelp", "LinkedIn"]) {
      await page.locator(`button:has-text('${label}')`).first().click().catch(() => {})
    }

    // Launch
    await page.locator("button:has-text('Launch')").first().click()
    console.log("✅ Cold campaign launched")

    await page.waitForTimeout(3000)
    const url = page.url()
    const urlMatch = url.match(/jobs?\/([a-zA-Z0-9\-_]+)/)
    if (urlMatch) coldJobId = urlMatch[1]
    
    if (!coldJobId) {
       const res = await db.query("SELECT id FROM jobs WHERE lead_type = 'cold' ORDER BY created_at DESC LIMIT 1")
       coldJobId = res.rows[0]?.id
       console.log(`✅ Using job ID from DB: ${coldJobId}`)
    }
  })

  test("STEP 2 — Wait for campaign to complete", async () => {
    if (!coldJobId) {
       const res = await db.query("SELECT id FROM jobs WHERE lead_type = 'cold' ORDER BY created_at DESC LIMIT 1")
       coldJobId = res.rows[0]?.id
    }
    expect(coldJobId).toBeDefined()

    const maxWait = 10 * 60 * 1000
    const pollInterval = 15000
    const start = Date.now()

    let completed = false
    while (Date.now() - start < maxWait) {
      await new Promise(r => setTimeout(r, pollInterval))
      const res = await db.query("SELECT status FROM jobs WHERE id = $1", [coldJobId])
      const status = res.rows[0]?.status
      console.log(`   [${Math.round((Date.now()-start)/1000)}s] Status: ${status}`)
      if (status === "complete" || status === "completed" || status === "done") {
        completed = true
        break
      }
    }
    expect(completed).toBe(true)
  }, 700000)

  test("STEP 3 — Verify 10 leads", async () => {
    const res = await db.query("SELECT COUNT(*) FROM leads WHERE job_id = $1", [coldJobId])
    const count = parseInt(res.rows[0].count)
    console.log(`✅ Total cold leads found: ${count}`)
    expect(count).toBeGreaterThanOrEqual(10)
  })

  test("STEP 4 — Spot check", async () => {
    const res = await db.query(`
      SELECT company_name as company, location, temperature as signals
      FROM leads WHERE job_id = $1 AND source_platform = 'Google Maps' LIMIT 5
    `, [coldJobId])
    
    res.rows.forEach((lead, i) => {
      console.log(`Lead ${i+1}: ${lead.company} @ ${lead.location}`)
      expect(lead.location).toMatch(/dubai|uae/i)
    })
  })
})
