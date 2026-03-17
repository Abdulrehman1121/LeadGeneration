// Database Integrity — Tests (LeadForge schema: contact_email, contact_phone, company_name)
const { Client } = require("pg");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../backend/.env") });

let db;

beforeAll(async () => {
  db = new Client({
    connectionString:
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@localhost:5432/leadforge",
  });
  await db.connect();
});

afterAll(async () => {
  await db.end();
});

describe("Database Integrity — Tests", () => {
  test("No saved leads have BOTH contact_email and contact_phone NULL", async () => {
    const res = await db.query(
      "SELECT COUNT(*) as count FROM leads WHERE (contact_email IS NULL OR contact_email = '') AND (contact_phone IS NULL OR contact_phone = '')"
    );
    expect(parseInt(res.rows[0].count, 10)).toBe(0);
  });

  test("No fake emails (example.com, test.com) in leads", async () => {
    const res = await db.query(
      `SELECT COUNT(*) as count FROM leads
       WHERE contact_email LIKE '%@example.%'
       OR contact_email LIKE '%@test.%'
       OR contact_email LIKE '%@placeholder.%'`
    );
    expect(parseInt(res.rows[0].count, 10)).toBe(0);
  });

  test("No 555 or 0000 phones in leads", async () => {
    const res = await db.query(
      `SELECT COUNT(*) as count FROM leads
       WHERE contact_phone LIKE '%555%'
       OR contact_phone LIKE '0000%'
       OR contact_phone = '1234567890'`
    );
    expect(parseInt(res.rows[0].count, 10)).toBe(0);
  });

  test("leads table has service_tags column", async () => {
    const res = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'leads' AND column_name = 'service_tags'
    `);
    expect(res.rows.length).toBe(1);
  });

  test("jobs table has services_selected column", async () => {
    const res = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'jobs' AND column_name = 'services_selected'
    `);
    expect(res.rows.length).toBe(1);
  });

  test("No leads saved without company name", async () => {
    const res = await db.query(
      "SELECT COUNT(*) as count FROM leads WHERE company_name IS NULL OR company_name = ''"
    );
    expect(parseInt(res.rows[0].count, 10)).toBe(0);
  });

  test("All leads have source_platform set", async () => {
    const res = await db.query(
      "SELECT COUNT(*) as count FROM leads WHERE source_platform IS NULL"
    );
    expect(parseInt(res.rows[0].count, 10)).toBe(0);
  });
});
