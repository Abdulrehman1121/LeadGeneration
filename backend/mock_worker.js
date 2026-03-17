// backend/mock_worker.js
// A simple worker that polls the DB for queued jobs and processes them
// Use this if Redis is not available for Bull.

const { Pool } = require("pg");
const { processScrapingJob } = require("./workers/scraper");
const dotenv = require("dotenv");
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

async function poll() {
  console.log("Mock Worker: Polling for queued jobs...");
  try {
    const { rows } = await pool.query(
      "UPDATE jobs SET status = 'running' WHERE id = (SELECT id FROM jobs WHERE status = 'queued' ORDER BY created_at ASC LIMIT 1) RETURNING *"
    );

    if (rows.length > 0) {
      const job = rows[0];
      console.log(`Mock Worker: Processing job ${job.id} (${job.lead_type})...`);
      
      const jobData = {
        jobId: job.id,
        leadType: job.lead_type,
        serviceType: job.service_type,
        services: job.services_selected,
        platforms: job.platforms,
        targetCount: job.target_count,
        niche: job.niche,
        location: job.location
      };

      try {
        const result = await processScrapingJob(jobData, pool);
        await pool.query(
          "UPDATE jobs SET status = 'done', leads_found = $1, finished_at = NOW() WHERE id = $2",
          [result?.leadsFound ?? 0, job.id]
        );
        console.log(`Mock Worker: Job ${job.id} completed. Found ${result?.leadsFound} leads.`);
      } catch (err) {
        console.error(`Mock Worker: Job ${job.id} failed:`, err.message);
        await pool.query(
          "UPDATE jobs SET status = 'failed', finished_at = NOW() WHERE id = $1",
          [job.id]
        );
      }
    }
  } catch (err) {
    console.error("Mock Worker Error:", err.message);
  }

  setTimeout(poll, 5000);
}

poll();
