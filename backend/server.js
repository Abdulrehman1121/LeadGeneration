// LeadForge Backend — Node.js + Express
// Real B2B Lead Generation Engine

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const Queue = require("bull");
const { v4: uuidv4 } = require("uuid");

const leadsRouter = require("./routes/leads");
const jobsRouter = require("./routes/jobs");
const { processScrapingJob } = require("./workers/scraper");

const app = express();
const PORT = process.env.PORT || 4000;

// ─── Database ───────────────────────────────────────────────
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/leadforge",
});

// Initialize tables
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS leads (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      company_name TEXT NOT NULL,
      contact_person TEXT,
      contact_email TEXT,
      contact_phone TEXT,
      website TEXT,
      linkedin TEXT,
      location TEXT,
      industry TEXT,
      service_tags TEXT[] DEFAULT '{}',
      score INTEGER DEFAULT 0,
      temperature TEXT DEFAULT 'Cold',
      intent_signal TEXT,
      source_platform TEXT NOT NULL,
      source_link TEXT NOT NULL,
      email_verified BOOLEAN DEFAULT FALSE,
      phone_verified BOOLEAN DEFAULT FALSE,
      job_id UUID,
      created_at TIMESTAMP DEFAULT NOW(),
      CONSTRAINT unique_source_link UNIQUE(source_link, contact_email)
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      lead_type TEXT NOT NULL,
      service_type TEXT, -- Deprecated in favor of services_selected
      services_selected TEXT[] DEFAULT '{}',
      platforms TEXT[] NOT NULL,
      target_count INTEGER DEFAULT 25,
      leads_found INTEGER DEFAULT 0,
      status TEXT DEFAULT 'queued',
      log TEXT[] DEFAULT '{}',
      niche TEXT,
      location TEXT,
      created_at TIMESTAMP DEFAULT NOW(),
      finished_at TIMESTAMP
    );

    -- Migration: ensure niche, location, services_selected, and leads.service_tags exist
    DO $$ 
    BEGIN 
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='leads' AND column_name='service_tags') THEN
        ALTER TABLE leads ADD COLUMN service_tags TEXT[] DEFAULT '{}';
      END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jobs' AND column_name='niche') THEN
        ALTER TABLE jobs ADD COLUMN niche TEXT;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jobs' AND column_name='location') THEN
        ALTER TABLE jobs ADD COLUMN location TEXT;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='jobs' AND column_name='services_selected') THEN
        ALTER TABLE jobs ADD COLUMN services_selected TEXT[];
      END IF;
      -- Backfill services_selected from service_type if empty
      UPDATE jobs SET services_selected = ARRAY[service_type] WHERE services_selected IS NULL AND service_type IS NOT NULL;
    END $$;

    CREATE INDEX IF NOT EXISTS idx_leads_score ON leads(score DESC);
    CREATE INDEX IF NOT EXISTS idx_leads_temp ON leads(temperature);
    CREATE INDEX IF NOT EXISTS idx_leads_job ON leads(job_id);
  `);
  console.log("✓ Database initialized");
}

// ─── Queue ───────────────────────────────────────────────────
const scrapingQueue = new Queue("scraping", {
  redis: { 
    host: process.env.REDIS_HOST || "localhost", 
    port: 6379,
    maxRetriesPerRequest: null 
  },
});

scrapingQueue.on("error", (err) => {
  console.warn("⚠️ Redis Queue Error (Check if Redis is running):", err.message);
});

// concurrency can be set via env or defaults to 1
const QUEUE_CONCURRENCY = parseInt(process.env.QUEUE_CONCURRENCY || "2", 10);
scrapingQueue.process(QUEUE_CONCURRENCY, async (job) => {
  return processScrapingJob(job.data, pool);
});

scrapingQueue.on("active", async (job) => {
  // mark database record as running when queue worker starts it
  try {
    await pool.query(
      "UPDATE jobs SET status = 'running' WHERE id = $1",
      [job.data.jobId]
    );
  } catch (e) {
    console.error("Failed to mark job running:", e.message);
  }
});

scrapingQueue.on("completed", async (job, result) => {
  try {
    await pool.query(
      "UPDATE jobs SET status = 'done', leads_found = $1, finished_at = NOW() WHERE id = $2",
      [result?.leadsFound ?? 0, job.data.jobId]
    );
  } catch (e) {
    console.error("Failed to mark job done:", e.message);
  }
});

scrapingQueue.on("failed", async (job, err) => {
  try {
    await pool.query(
      "UPDATE jobs SET status = 'failed', finished_at = NOW() WHERE id = $1",
      [job.data.jobId]
    );
  } catch (e) {
    console.error("Failed to mark job failed:", e.message);
  }
  console.error("Job failed:", err?.message || err);
});

// ─── Recovery: Re-queue stuck jobs ──────────────────────────
async function recoveryStuckJobs() {
  try {
    const { rows } = await pool.query(
      "SELECT id, lead_type, service_type, services_selected, platforms, target_count, niche, location FROM jobs WHERE status = 'queued' LIMIT 50"
    );
    
    if (rows.length > 0) {
      console.log(`🔄 Recovering ${rows.length} stuck jobs from database...`);
      
      for (const job of rows) {
        const servicesSelected = Array.isArray(job.services_selected) && job.services_selected.length > 0
          ? job.services_selected
          : (job.service_type ? [job.service_type] : []);
        const jobData = {
          jobId: job.id,
          leadType: job.lead_type,
          serviceType: job.service_type || servicesSelected[0],
          services: servicesSelected,
          platforms: job.platforms,
          targetCount: job.target_count,
          niche: job.niche,
          location: job.location
        };
        
        // Re-add to queue
        await scrapingQueue.add(jobData, { jobId: job.id, attempts: 2, backoff: { type: "fixed", delay: 5000 } });
        console.log(`  ✓ Re-queued job: ${job.id}`);
      }
      
      await pool.query(
        "UPDATE jobs SET status = 'running' WHERE status = 'queued' AND id IN (SELECT id FROM jobs WHERE status = 'queued' LIMIT 50)"
      );
      
      console.log(`✓ Recovery complete: ${rows.length} jobs re-queued`);
    }
  } catch (err) {
    console.error("⚠️ Recovery failed:", err.message);
  }
}

// ─── Middleware ──────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── Routes ─────────────────────────────────────────────────
app.use("/api/leads", leadsRouter(pool));
app.use("/api/jobs", jobsRouter(pool, scrapingQueue));

app.get("/api/health", (req, res) => res.json({ status: "ok", timestamp: new Date() }));

// ─── Start ──────────────────────────────────────────────────
initDB().then(async () => {
  // Recover stuck jobs before starting server
  await recoveryStuckJobs();
  
  app.listen(PORT, () => console.log(`LeadForge API running on :${PORT}`));
}).catch(err => {
  console.error("Failed to start:", err);
  process.exit(1);
});
