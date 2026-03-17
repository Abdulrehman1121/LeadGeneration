// Lead Count Verification — run after campaigns complete (optional, slow)
// Requires: backend + Redis + completed hot/cold jobs. Skip in CI: test.skip()
const { Client } = require("pg");
const fetch = require("node-fetch");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../backend/.env") });

const API = "http://localhost:4000";
let db;

beforeAll(async () => {
  db = new Client({
    connectionString:
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@localhost:5432/leadforge",
  });
  await db.connect();
}, 10000);

afterAll(async () => {
  if (db) await db.end();
});

describe("Lead Count Verification", () => {
  test("Leads table has expected columns for job_id", async () => {
    const res = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'leads' AND column_name IN ('job_id', 'contact_email', 'service_tags')
    `);
    expect(res.rows.length).toBe(3);
  });

  test("Any lead with job_id has contact_email and contact_phone", async () => {
    const res = await db.query(`
      SELECT COUNT(*) as bad FROM leads
      WHERE job_id IS NOT NULL
      AND (contact_email IS NULL OR contact_email = '' OR contact_phone IS NULL OR contact_phone = '')
    `);
    expect(parseInt(res.rows[0].bad, 10)).toBe(0);
  });
});
