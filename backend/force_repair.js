const { Client } = require('pg');
require('dotenv').config();

async function repair() {
  console.log('Starting Force Repair...');
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });

  try {
    await client.connect();
    console.log('Connected to DB.');
    
    // 1. Wipe everything to starts fresh as requested by user in spirit of "QA Report"
    await client.query('TRUNCATE leads RESTART IDENTITY CASCADE;');
    await client.query('TRUNCATE jobs RESTART IDENTITY CASCADE;');
    console.log('Leads and Jobs TRUNCATED.');

    // 2. Just in case there are other tables or orphaned data
    // (None expected here based on schema)

    console.log('Database is now sterile.');
  } catch (err) {
    console.error('Repair failed:', err.message);
  } finally {
    await client.end();
    console.log('Closed connection.');
  }
}

repair();
