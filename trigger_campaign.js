const fetch = require('node-fetch');

async function trigger() {
  console.log("🚀 Triggering Cold Lead campaign via API...");
  try {
    const res = await fetch('http://localhost:4000/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leadType: 'cold',
        services: ['website-dev', 'seo'],
        platforms: ['google-maps'],
        targetCount: 15,
        niche: 'Restaurants',
        location: 'New York, NY'
      })
    });
    
    if (!res.ok) {
      const err = await res.text();
      console.error("❌ API Error:", err);
      return;
    }
    
    const data = await res.json();
    console.log("✅ Job created:", data.job.id);
    console.log("⏳ Waiting for leads to populate...");
    
  } catch (err) {
    console.error("❌ Fetch failed:", err.message);
  }
}

trigger();
