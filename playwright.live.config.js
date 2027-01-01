const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/browser',
  testMatch: ['live-release.spec.js', 'interaction-audit.spec.js'],
  timeout: 90000,
  retries: 1,
  use: {
    baseURL: 'https://adeyemilukman495-netizen.github.io/Trendplus-/',
    browserName: 'chromium',
    trace: 'retain-on-failure'
  }
});
