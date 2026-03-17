// routes/leads.js — CRUD + export for leads

const express = require("express");
const ExcelJS = require("exceljs");

module.exports = function (pool) {
  const router = express.Router();

  // GET /api/leads — list all leads with stats
  router.get("/", async (req, res) => {
    try {
      const { rows: leads } = await pool.query(
        "SELECT * FROM leads ORDER BY score DESC, created_at DESC LIMIT 1000"
      );

      const { rows: [stats] } = await pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE TRUE) AS total,
          COUNT(*) FILTER (WHERE temperature = 'Hot') AS hot,
          COUNT(*) FILTER (WHERE temperature = 'Warm') AS warm,
          COUNT(*) FILTER (WHERE temperature = 'Cold') AS cold,
          COUNT(*) FILTER (WHERE email_verified = TRUE) AS verified
        FROM leads
      `);

      res.json({
        leads: leads.map(mapLead),
        stats: {
          total: parseInt(stats.total),
          hot: parseInt(stats.hot),
          warm: parseInt(stats.warm),
          cold: parseInt(stats.cold),
          verified: parseInt(stats.verified),
        },
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Database error" });
    }
  });

  // GET /api/leads/export/excel
  router.get("/export/excel", async (req, res) => {
    try {
      const { rows: leads } = await pool.query(
        "SELECT * FROM leads ORDER BY score DESC"
      );

      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Leads");

      sheet.columns = [
        { header: "Company", key: "company_name", width: 30 },
        { header: "Contact Person", key: "contact_person", width: 20 },
        { header: "Email", key: "contact_email", width: 30 },
        { header: "Phone", key: "contact_phone", width: 18 },
        { header: "Website", key: "website", width: 30 },
        { header: "LinkedIn", key: "linkedin", width: 30 },
        { header: "Location", key: "location", width: 20 },
        { header: "Industry", key: "industry", width: 20 },
        { header: "Score", key: "score", width: 8 },
        { header: "Temperature", key: "temperature", width: 12 },
        { header: "Intent Signal", key: "intent_signal", width: 40 },
        { header: "Platform", key: "source_platform", width: 15 },
        { header: "Source Link", key: "source_link", width: 50 },
        { header: "Email Verified", key: "email_verified", width: 14 },
      ];

      // Style header row
      sheet.getRow(1).eachCell(cell => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0D1117" } };
      });

      leads.forEach(lead => sheet.addRow(lead));

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", "attachment; filename=leadforge-leads.xlsx");
      await workbook.xlsx.write(res);
      res.end();
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Export failed" });
    }
  });

  // DELETE /api/leads/:id
  router.delete("/:id", async (req, res) => {
    try {
      await pool.query("DELETE FROM leads WHERE id = $1", [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Delete failed" });
    }
  });

  // DELETE /api/leads (delete all leads)
  router.delete("/", async (req, res) => {
    try {
      const { rowCount } = await pool.query("DELETE FROM leads");
      res.json({ message: `${rowCount} leads deleted successfully` });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to delete leads" });
    }
  });

  return router;
};

function mapLead(row) {
  return {
    id: row.id,
    companyName: row.company_name,
    contactPerson: row.contact_person,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    website: row.website,
    linkedIn: row.linkedin,
    location: row.location,
    industry: row.industry,
    score: row.score,
    temperature: row.temperature,
    intentSignal: row.intent_signal,
    sourcePlatform: row.source_platform,
    sourceLink: row.source_link,
    emailVerified: row.email_verified,
    phoneVerified: row.phone_verified,
    createdAt: row.created_at,
  };
}
