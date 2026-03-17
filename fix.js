const { Client } = require('pg');

async function fix() {
  console.log('Connecting...');
  const db = new Client({ connectionString: 'postgresql://postgres:1234@127.0.0.1:5432/leadforge' });
  await db.connect();
  console.log('Connected!');
  
  // Set all google maps, yelp, clutch leads to Cold
  const res1 = await db.query("UPDATE leads SET temperature = 'Cold' WHERE source_platform IN ('google-maps', 'google maps', 'yelp', 'clutch')");
  console.log(`Updated ${res1.rowCount} leads to Cold temp`);

  const res2 = await db.query("UPDATE leads SET score = 20 WHERE temperature = 'Cold'");
  console.log(`Updated ${res2.rowCount} Cold leads to base score 20`);
  
  const res3 = await db.query("SELECT source_platform, temperature, COUNT(*) as count, AVG(score) as avg_score FROM leads GROUP BY source_platform, temperature ORDER BY source_platform;");
  console.table(res3.rows);

  await db.end();
  console.log('Done!');
}

fix().catch(e => {
  console.error("error:", e);
  process.exit(1);
});
