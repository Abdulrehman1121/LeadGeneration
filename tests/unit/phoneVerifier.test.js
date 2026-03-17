// Phone Verifier — Unit Tests (adapted to LeadForge: returns { valid, reason, format })
const { verifyPhone } = require("../../backend/lib/phoneVerifier");

describe("Phone Verifier — Unit Tests", () => {
  test("+15550101 is rejected as fictional", () => {
    const result = verifyPhone("+15550101");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/fake|555|invalid|parse/i);
  });

  test("0000000000 is rejected", () => {
    const result = verifyPhone("0000000000");
    expect(result.valid).toBe(false);
  });

  test("1234567890 is rejected as sequential", () => {
    const result = verifyPhone("1234567890");
    expect(result.valid).toBe(false);
  });

  test("9999999999 rejected — 5+ repeated digits", () => {
    const result = verifyPhone("9999999999");
    expect(result.valid).toBe(false);
  });

  test("12345 rejected — too short", () => {
    const result = verifyPhone("12345");
    expect(result.valid).toBe(false);
  });

  test("+971501234876 is valid UAE number", () => {
    const result = verifyPhone("+971501234876");
    expect(result.valid).toBe(true);
    expect(result.format).toBeDefined();
  });

  test("+923001234567 is valid Pakistan number", () => {
    const result = verifyPhone("+923001234567");
    expect(result.valid).toBe(true);
  });

  test("Valid US number (non-555) passes", () => {
    const result = verifyPhone("+12024561111");
    expect(result.valid).toBe(true);
  });

  test("Null phone does not throw", () => {
    expect(() => verifyPhone(null)).not.toThrow();
    expect(verifyPhone(null).valid).toBe(false);
  });

  test("Empty string is rejected", () => {
    const result = verifyPhone("");
    expect(result.valid).toBe(false);
  });
});
