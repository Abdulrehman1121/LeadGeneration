// Email Verifier — Unit Tests
const { verifyEmail } = require("../../backend/lib/emailVerifier");

describe("Email Verifier — Unit Tests", () => {
  test("test@test.com is rejected", async () => {
    const result = await verifyEmail("test@test.com");
    expect(result.valid).toBe(false);
  });

  test("contact@example.com is rejected", async () => {
    const result = await verifyEmail("contact@example.com");
    expect(result.valid).toBe(false);
  });

  test("noreply@ pattern is rejected", async () => {
    const result = await verifyEmail("noreply@somecompany.com");
    expect(result.valid).toBe(false);
  });

  test("mailinator.com is rejected as disposable", async () => {
    const result = await verifyEmail("temp@mailinator.com");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/disposable|fake/i);
  });

  test("Invalid syntax fails at step 1", async () => {
    const result = await verifyEmail("notanemail@");
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/syntax|empty|invalid/i);
  });

  test("Empty email string is rejected", async () => {
    const result = await verifyEmail("");
    expect(result.valid).toBe(false);
  });

  test("Null email does not throw", async () => {
    await expect(verifyEmail(null)).resolves.toMatchObject({
      valid: false,
    });
  });

  test("placeholder domain is rejected", async () => {
    const result = await verifyEmail("user@placeholder.com");
    expect(result.valid).toBe(false);
  });
});
