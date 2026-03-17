// Lead Quality Filter — Unit Tests (LeadForge uses validateLeadQuality(lead, leadType) → { reject, reason })
const { validateLeadQuality } = require("../../backend/lib/leadQualityFilter");

const makeHotLead = (overrides) => ({
  intentSignal: "",
  companyName: "BrightStack Solutions",
  industry: "",
  contactPerson: "Sarah Johnson",
  role: "Founder & CEO",
  ...overrides,
});

const makeColdLead = (overrides) => ({
  intentSignal: "",
  companyName: "Al Mansouri Restaurant",
  industry: "Restaurant",
  contactPerson: "Ahmed Al Mansouri",
  role: "Owner",
  ...overrides,
});

describe("Lead Quality Filter — Unit Tests", () => {
  test("Valid hot lead with decision-maker passes", () => {
    const result = validateLeadQuality(
      makeHotLead({
        intentSignal: "We just raised seed funding and need to build our MVP fast",
      }),
      "hot"
    );
    expect(result.reject).toBe(false);
  });

  test("Job seeker signal rejected", () => {
    const result = validateLeadQuality(
      makeHotLead({
        intentSignal: "I am looking for a job as a developer",
      }),
      "hot"
    );
    expect(result.reject).toBe(true);
    expect(result.reason).toBeDefined();
  });

  test("Hiring post rejected", () => {
    const result = validateLeadQuality(
      makeHotLead({
        intentSignal: "We are hiring a senior developer to join our team",
      }),
      "hot"
    );
    expect(result.reject).toBe(true);
    expect(result.reason).toMatch(/job|hiring|freelancer/i);
  });

  test("Intern role rejected", () => {
    const result = validateLeadQuality(
      makeHotLead({ role: "Intern", contactPerson: "Jane Doe" }),
      "hot"
    );
    expect(result.reject).toBe(true);
    expect(result.reason).toMatch(/role/i);
  });

  test("Recruiter role rejected", () => {
    const result = validateLeadQuality(
      makeHotLead({ role: "Recruiter", contactPerson: "Jane Doe" }),
      "hot"
    );
    expect(result.reject).toBe(true);
  });

  test("HR role rejected", () => {
    const result = validateLeadQuality(
      makeHotLead({ role: "HR Manager", contactPerson: "Jane Doe" }),
      "hot"
    );
    expect(result.reject).toBe(true);
  });

  test("Junior Developer role rejected", () => {
    const result = validateLeadQuality(
      makeHotLead({ role: "Junior Developer", contactPerson: "Jane Doe" }),
      "hot"
    );
    expect(result.reject).toBe(true);
  });

  test("Open to work signal rejected", () => {
    const result = validateLeadQuality(
      makeHotLead({
        intentSignal: "I am open to work and available for freelance",
      }),
      "hot"
    );
    expect(result.reject).toBe(true);
  });

  test("Scaling signal accepted", () => {
    const result = validateLeadQuality(
      makeHotLead({
        intentSignal: "We are scaling our company and need digital marketing",
      }),
      "hot"
    );
    expect(result.reject).toBe(false);
  });

  test("Funding signal accepted", () => {
    const result = validateLeadQuality(
      makeHotLead({
        intentSignal: "Just raised Series A and looking for an agency",
      }),
      "hot"
    );
    expect(result.reject).toBe(false);
  });

  test("Valid cold lead passes", () => {
    const result = validateLeadQuality(makeColdLead(), "cold");
    expect(result.reject).toBe(false);
  });

  test("Cold lead missing valid person name rejected", () => {
    const result = validateLeadQuality(
      makeColdLead({ contactPerson: "Admin" }),
      "cold"
    );
    expect(result.reject).toBe(true);
  });

  test("Cold lead with empty contact person rejected", () => {
    const result = validateLeadQuality(
      makeColdLead({ contactPerson: "" }),
      "cold"
    );
    expect(result.reject).toBe(true);
  });
});
