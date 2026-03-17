const { Pool } = require("pg");
const { processScrapingJob } = require("./workers/scraper");
const { v4: uuidv4 } = require("uuid");
require("dotenv").config();

async function runOneOff() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  const jobId = uuidv4();
  const jobData = {
    jobId,
    leadType: "hot",
    serviceType: "website-dev",
    platforms: ["reddit"],
    targetCount: 1
  };

  console.log("🚀 Starting direct lead generation (bypassing Redis)...");
  
  try {
    // 1. Create the job record so it shows up in UI
    await pool.query(
      `INSERT INTO jobs (id, lead_type, service_type, platforms, target_count, status)
       VALUES ($1, $2, $3, $4, $5, 'running')`,
      [jobId, jobData.leadType, jobData.serviceType, jobData.platforms, jobData.targetCount]
    );

    // 2. Run the actual scraper logic
    // This will use Playwright to find a real business, crawl their site, and verify their email.
    const result = await processScrapingJob(jobData, pool);
    
    console.log(`✅ Success! Generated ${result.leadsFound} lead(s).`);
    
    // 3. Mark job as done
    await pool.query(
      "UPDATE jobs SET status = 'done', leads_found = $1, finished_at = NOW() WHERE id = $2",
      [result.leadsFound, jobId]
    );

  } catch (err) {
    console.error("❌ Lead generation failed:", err);
    await pool.query("UPDATE jobs SET status = 'failed' WHERE id = $1", [jobId]);
  } finally {
    await pool.end();
  }
}

runOneOff();
