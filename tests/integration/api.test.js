// LeadForge API — Integration Tests (HTTP to localhost:4000)
const fetch = require("node-fetch");

const API = "http://localhost:4000";

describe("LeadForge API — Integration Tests", () => {
  let hotJobId, coldJobId;

  test("GET /api/health returns 200", async () => {
    const res = await fetch(`${API}/api/health`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
  });

  test("POST /api/jobs creates hot lead job", async () => {
    const res = await fetch(`${API}/api/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadType: "hot",
        services: ["website-dev", "seo", "digital-marketing"],
        platforms: ["linkedin", "reddit"],
        targetCount: 10,
      }),
    });
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.job).toBeDefined();
    expect(data.job.id).toBeDefined();
    expect(["queued", "running", "done", "failed"]).toContain(data.job.status);
    hotJobId = data.job.id;
  });

  test("POST /api/jobs creates cold lead job with niche and location", async () => {
    const res = await fetch(`${API}/api/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadType: "cold",
        services: ["branding", "social-media", "website-dev"],
        platforms: ["google-maps"],
        targetCount: 10,
        niche: "Restaurants",
        location: "Dubai, UAE",
      }),
    });
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.job).toBeDefined();
    expect(data.job.id).toBeDefined();
    coldJobId = data.job.id;
  });

  test("POST /api/jobs rejects request with no services", async () => {
    const res = await fetch(`${API}/api/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadType: "hot",
        services: [],
        platforms: ["linkedin"],
      }),
    });
    expect(res.status).toBe(400);
    const data = await res.json().catch(() => ({}));
    expect(data.error || "").toMatch(/service|required/i);
  });

  test("POST /api/jobs rejects request with no platforms", async () => {
    const res = await fetch(`${API}/api/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadType: "hot",
        services: ["seo"],
        platforms: [],
      }),
    });
    expect(res.status).toBe(400);
    const data = await res.json().catch(() => ({}));
    expect(data.error || "").toMatch(/platform|required/i);
  });

  test("POST /api/jobs rejects cold lead with no location", async () => {
    const res = await fetch(`${API}/api/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leadType: "cold",
        services: ["seo"],
        platforms: ["google-maps"],
        niche: "Restaurants",
        location: "",
      }),
    });
    expect(res.status).toBe(400);
    const data = await res.json().catch(() => ({}));
    expect(data.error || "").toMatch(/location|niche|required/i);
  });

  test("GET /api/jobs/:id returns job status", async () => {
    if (!hotJobId) return;
    const res = await fetch(`${API}/api/jobs/${hotJobId}`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.job).toBeDefined();
    expect(data.job.status).toBeDefined();
    expect(data.job.platforms).toBeDefined();
  });

  test("GET /api/leads returns leads array", async () => {
    const res = await fetch(`${API}/api/leads`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.leads)).toBe(true);
    expect(data.stats).toBeDefined();
  });

  test("GET /api/jobs/invalid-id returns 404", async () => {
    const res = await fetch(
      `${API}/api/jobs/00000000-0000-0000-0000-000000000099`
    );
    expect(res.status).toBe(404);
  });
});
