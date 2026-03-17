const { Client } = require('pg');
const client = new Client({ connectionString: 'postgresql://postgres:1234@localhost:5432/leadforge' });
async function run() {
  await client.connect();
  const res = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'leads'");
  console.log(res.rows.map(r => r.column_name));
  const res2 = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'jobs'");
  console.log('JOBS:', res2.rows.map(r => r.column_name));
  await client.end();
}
run();
