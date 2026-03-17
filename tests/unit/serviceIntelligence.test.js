// Service Intelligence — Unit Tests (adapted to LeadForge API)
const {
  getMergedServiceConfig,
  filterAndTagLead,
} = require("../../backend/lib/serviceIndustries");

// Helper: get industries array (codebase has getMergedServiceConfig only)
function getMergedIndustries(services) {
  const config = getMergedServiceConfig(services);
  return config.industries || [];
}

// Helper: tag lead by category and services (uses filterAndTagLead; tags are service IDs)
function tagLeadWithServices(category, services) {
  const config = getMergedServiceConfig(services);
  const result = filterAndTagLead(category, config);
  return result ? result.serviceTags : [];
}

describe("Service Intelligence — Unit Tests", () => {
  test("Single service returns correct industries", () => {
    const config = getMergedServiceConfig(["seo"]);
    expect(config.industries).toBeDefined();
    expect(config.industries.length).toBeGreaterThan(0);
    expect(
      config.industries.some(
        (ind) =>
          /law firm|clinic|restaurant/i.test(ind)
      )
    ).toBe(true);
  });

  test("Multi-service merges all industries without duplicates", () => {
    const config = getMergedServiceConfig(["seo", "branding", "social-media"]);
    const industries = config.industries;
    const unique = [...new Set(industries)];
    expect(unique.length).toBe(industries.length);
    const single = getMergedServiceConfig(["seo"]).industries;
    expect(industries.length).toBeGreaterThan(single.length);
  });

  test("Unknown service ID does not crash — returns empty safely", () => {
    expect(() => {
      const config = getMergedServiceConfig(["nonexistent-service-xyz"]);
      expect(config.industries).toBeDefined();
      expect(Array.isArray(config.industries)).toBe(true);
    }).not.toThrow();
  });

  test("All 12 services merged without crash or duplicate", () => {
    const ALL_12 = [
      "website-dev",
      "mobile-app",
      "saas-dev",
      "ui-ux",
      "seo",
      "digital-marketing",
      "ai-automation",
      "chatbot",
      "erp-crm",
      "branding",
      "ml",
      "social-media",
    ];
    expect(() => {
      const config = getMergedServiceConfig(ALL_12);
      expect(config.industries.length).toBeGreaterThan(0);
      const unique = [...new Set(config.industries)];
      expect(unique.length).toBe(config.industries.length);
    }).not.toThrow();
  });

  test("Lead tagged correctly when category matches service", () => {
    const config = getMergedServiceConfig(["seo", "branding", "social-media"]);
    const result = filterAndTagLead("Restaurant", config);
    expect(result).not.toBeNull();
    expect(result.matched).toBe(true);
    expect(Array.isArray(result.serviceTags)).toBe(true);
    expect(result.serviceTags.length).toBeGreaterThan(0);
  });

  test("Lead gets no match when category matches no service", () => {
    const config = getMergedServiceConfig(["seo", "branding"]);
    const result = filterAndTagLead("Government Ministry", config);
    expect(result).toBeNull();
  });

  test("getMergedIndustries returns array for valid services", () => {
    const industries = getMergedIndustries(["website-dev", "seo"]);
    expect(Array.isArray(industries)).toBe(true);
    expect(industries.length).toBeGreaterThan(0);
  });
});
