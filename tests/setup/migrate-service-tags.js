// One-time migration: add leads.service_tags if missing
const { Client } = require("pg");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../../backend/.env") });

async function run() {
  const db = new Client({
    connectionString:
      process.env.DATABASE_URL ||
      "postgresql://postgres:postgres@localhost:5432/leadforge",
  });
  await db.connect();
  const r = await db.query(`
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leads' AND column_name = 'service_tags'
  `);
  if (r.rows.length === 0) {
    await db.query("ALTER TABLE leads ADD COLUMN service_tags TEXT[] DEFAULT '{}'");
    console.log("Added leads.service_tags");
  } else {
    console.log("leads.service_tags already exists");
  }
  await db.end();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
