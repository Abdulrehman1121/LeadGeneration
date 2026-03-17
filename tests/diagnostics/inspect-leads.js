const { Client } = require("pg");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../backend/.env") });

async function inspect() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  console.log("--- DATABASE INSPECTION ---");
  const res = await client.query("SELECT id, company_name, contact_email, contact_phone, temperature, source_platform FROM leads ORDER BY created_at DESC LIMIT 5");
  console.table(res.rows);
  
  const jobs = await client.query("SELECT id, status, leads_found FROM jobs ORDER BY created_at DESC LIMIT 3");
  console.log("--- RECENT JOBS ---");
  console.table(jobs.rows);
  
  await client.end();
}

inspect().catch(console.error);
