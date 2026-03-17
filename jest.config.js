module.exports = {
  testEnvironment: "node",
  testMatch: ["**/tests/**/*.test.js"],
  testPathIgnorePatterns: ["/node_modules/", "/backend/node_modules/", "/frontend/"],
  verbose: true,
  forceExit: true,
  testTimeout: 30000,
};
