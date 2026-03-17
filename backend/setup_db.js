const { Client } = require('pg');

async function setup() {
  const client = new Client({
    connectionString: "postgresql://postgres:1234@localhost:5432/postgres",
  });

  try {
    await client.connect();
    console.log("Connected to postgres");
    
    const res = await client.query("SELECT 1 FROM pg_database WHERE datname = 'leadforge'");
    if (res.rowCount === 0) {
      console.log("Creating leadforge database...");
      await client.query("CREATE DATABASE leadforge");
      console.log("leadforge database created");
    } else {
      console.log("leadforge database already exists");
    }
  } catch (err) {
    console.error("Failed to connect to postgres:", err.message);
  } finally {
    await client.end();
  }
}

setup();
