// routes/jobs.js — Campaign job management

const express = require("express");
const { v4: uuidv4 } = require("uuid");

module.exports = function (pool, queue) {
  const router = express.Router();

  // GET /api/jobs
  router.get("/", async (req, res) => {
    try {
      const { rows } = await pool.query(
        "SELECT * FROM jobs ORDER BY created_at DESC LIMIT 50"
      );

      // synchronize status with queue state if possible
      const jobs = [];
      for (const row of rows) {
        let status = row.status;

        // if queued or running according to db, check actual queue
        const qjob = await queue.getJob(row.id);
        if (qjob) {
          const state = await qjob.getState();
          if (state === "active") status = "running";
          else if (state === "waiting" || state === "delayed") status = "queued";
          else if (state === "completed") status = "done";
          else if (state === "failed") status = "failed";
        } else {
          // job not present in queue but DB still says queued; mark failed
          if (status === "queued") {
            status = "failed";
          }
        }

        jobs.push({ ...mapJob(row), status });
      }

      res.json({ jobs });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Database error" });
    }
  });

  // POST /api/jobs — start a new campaign
  router.post("/", async (req, res) => {
    const { leadType, serviceType, services, platforms, targetCount, niche, location } = req.body;

    // Backward compatibility: use serviceType if services not provided
    const servicesSelected = Array.isArray(services) ? services : (serviceType ? [serviceType] : []);

    // Validate inputs
    if (!leadType || !servicesSelected.length || !platforms?.length) {
      return res.status(400).json({ error: "leadType, services (one or more), and platforms are required" });
    }

    if (leadType === "cold") {
      const nicheTrim = typeof niche === "string" ? niche.trim() : "";
      const locationTrim = typeof location === "string" ? location.trim() : "";
      if (!nicheTrim || !locationTrim) {
        return res.status(400).json({ error: "Niche and Location are required for cold leads and cannot be empty" });
      }
    }

    if (!["hot", "cold", "warm"].includes(leadType)) {
      return res.status(400).json({ error: "leadType must be hot, warm, or cold" });
    }

    const HOT_PLATFORMS = [
      "linkedin", "twitter", "reddit", "product-hunt",
      "indiehackers", "facebook", "wellfound"
    ];

    const WARM_PLATFORMS = [
      "indeed", "glassdoor", "remoteok", "wellfound"
    ];

    const COLD_PLATFORMS = [
      "google-maps", "yelp", "yellow-pages", "bbb",
      "clutch", "bark", "angi", "houzz", "justdial",
      "trustpilot", "foursquare"
    ];

    // Validate platform compatibility with campaign type
    const incompatible = [];
    for (const platform of platforms) {
      if (leadType === "hot" && COLD_PLATFORMS.includes(platform)) {
        incompatible.push(`"${platform}" cannot be used in a Hot Lead campaign — it is a Cold Lead directory platform`);
      }
      if (leadType === "cold" && HOT_PLATFORMS.includes(platform)) {
        incompatible.push(`"${platform}" cannot be used in a Cold Lead campaign — it is a Hot Lead intent platform`);
      }
    }

    if (incompatible.length > 0) {
      return res.status(400).json({
        error: "Incompatible platforms for campaign type",
        details: incompatible
      });
    }

    const count = Math.min(Math.max(parseInt(targetCount) || 25, 1), 500);

    try {
      const jobId = uuidv4();

      // Save job record
      const nicheVal = leadType === "cold" && niche ? String(niche).trim() : null;
      const locationVal = leadType === "cold" && location ? String(location).trim() : null;
      
      const firstService = servicesSelected[0] || "General";

      await pool.query(
        `INSERT INTO jobs (id, lead_type, service_type, services_selected, platforms, target_count, niche, location, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'queued')`,
        [jobId, leadType, firstService, servicesSelected, platforms, count, nicheVal, locationVal]
      );

      // Enqueue scraping work
      try {
        await queue.add(
          { 
            jobId, 
            leadType, 
            serviceType: firstService, 
            services: servicesSelected,
            platforms, 
            targetCount: count, 
            niche: nicheVal, 
            location: locationVal 
          },
          { jobId: jobId, attempts: 2, backoff: { type: "fixed", delay: 5000 } }
        );
      } catch (qerr) {
        // remove job record if queueing fails
        await pool.query("DELETE FROM jobs WHERE id = $1", [jobId]);
        console.error("Queue add failed, job row removed:", qerr.message);
        return res.status(500).json({ error: "Failed to enqueue job" });
      }

      const { rows: [job] } = await pool.query(
        "SELECT * FROM jobs WHERE id = $1",
        [jobId]
      );

      res.status(201).json({ job: mapJob(job) });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to create job" });
    }
  });

  // GET /api/jobs/:id
  router.get("/:id", async (req, res) => {
    try {
      const { rows } = await pool.query(
        "SELECT * FROM jobs WHERE id = $1",
        [req.params.id]
      );
      if (!rows.length) return res.status(404).json({ error: "Job not found" });
      res.json({ job: mapJob(rows[0]) });
    } catch (err) {
      res.status(500).json({ error: "Database error" });
    }
  });

  // DELETE /api/jobs/:id
  router.delete("/:id", async (req, res) => {
    try {
      // First delete associated leads
      await pool.query("DELETE FROM leads WHERE job_id = $1", [req.params.id]);
      
      // Then delete the job
      const { rowCount } = await pool.query("DELETE FROM jobs WHERE id = $1", [req.params.id]);
      
      if (rowCount === 0) return res.status(404).json({ error: "Job not found" });
      
      res.json({ message: "Job and associated leads deleted successfully" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to delete job" });
    }
  });

  // DELETE /api/jobs (delete all jobs)
  router.delete("/", async (req, res) => {
    try {
      // Delete all leads first
      await pool.query("DELETE FROM leads");
      
      // Then delete all jobs
      const { rowCount } = await pool.query("DELETE FROM jobs");
      
      res.json({ message: `${rowCount} jobs and all leads deleted successfully` });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to delete jobs" });
    }
  });

  return router;
};

function mapJob(row) {
  return {
    id: row.id,
    leadType: row.lead_type,
    serviceType: row.service_type,
    platforms: row.platforms,
    targetCount: row.target_count,
    leadsFound: row.leads_found,
    niche: row.niche,
    location: row.location,
    status: row.status,
    log: row.log,
    createdAt: row.created_at,
    finishedAt: row.finished_at,
  };
}
