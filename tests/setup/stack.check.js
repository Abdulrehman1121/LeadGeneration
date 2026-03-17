require('dotenv').config()
const fetch = require("node-fetch")
const { Client } = require("pg")
const redis = require("redis")

async function checkStack() {
  const results = []

  // CHECK 1 — Redis
  try {
    const client = redis.createClient({
      url: process.env.REDIS_URL || "redis://localhost:6379"
    })
    await client.connect()
    await client.ping()
    await client.disconnect()
    results.push({ name: "Redis", pass: true })
  } catch (e) {
    results.push({ name: "Redis", pass: false, error: e.message })
  }

  // CHECK 2 — Backend API
  try {
    const res = await fetch("http://localhost:4000/api/health")
    const body = await res.json()
    results.push({
      name: "Backend API :4000",
      pass: res.status === 200 && body.status === "ok"
    })
  } catch (e) {
    results.push({
      name: "Backend API :4000",
      pass: false,
      error: e.message
    })
  }

  // CHECK 3 — Frontend
  try {
    const res = await fetch("http://localhost:3000")
    results.push({
      name: "Frontend :3000",
      pass: res.status === 200
    })
  } catch (e) {
    results.push({
      name: "Frontend :3000",
      pass: false,
      error: e.message
    })
  }

  // CHECK 4 — Database
  try {
    const db = new Client({
      connectionString: process.env.DATABASE_URL
    })
    await db.connect()
    await db.query("SELECT 1")
    await db.end()
    results.push({ name: "PostgreSQL", pass: true })
  } catch (e) {
    results.push({
      name: "PostgreSQL",
      pass: false,
      error: e.message
    })
  }

  // CHECK 5 — Jobs table has services_selected
  try {
    const db = new Client({
      connectionString: process.env.DATABASE_URL
    })
    await db.connect()
    const r = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'jobs'
      AND column_name = 'services_selected'
    `)
    await db.end()
    results.push({
      name: "jobs.services_selected column",
      pass: r.rows.length > 0
    })
  } catch (e) {
    results.push({
      name: "jobs.services_selected",
      pass: false,
      error: e.message
    })
  }

  // CHECK 6 — Leads table has service_tags
  try {
    const db = new Client({
      connectionString: process.env.DATABASE_URL
    })
    await db.connect()
    const r = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'leads'
      AND column_name = 'service_tags'
    `)
    await db.end()
    results.push({
      name: "leads.service_tags column",
      pass: r.rows.length > 0
    })
  } catch (e) {
    results.push({
      name: "leads.service_tags",
      pass: false,
      error: e.message
    })
  }

  // PRINT RESULTS
  console.log("\n═══════════ STACK CHECK ═══════════")
  let allPass = true
  results.forEach(r => {
    const icon = r.pass ? "✅" : "❌"
    console.log(`${icon} ${r.name}${r.error ? ": " + r.error : ""}`)
    if (!r.pass) allPass = false
  })

  if (!allPass) {
    console.log("\n❌ Stack not ready. Fix issues above first.")
    process.exit(1)
  } else {
    console.log("\n✅ Full stack is ready. Starting lead generation.")
    process.exit(0)
  }
}

checkStack()
