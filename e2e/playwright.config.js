// UI tests against the stack from compose.yml (frontend image under test + backend from ghcr).
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests',
    timeout: 90_000,
    expect: { timeout: 20_000 }, // jobs move on scheduler passes (every ~2 s)
    fullyParallel: false,
    workers: 1, // one scheduler and shared nodes: scenarios must not compete for them
    retries: 0, // a flaky UI test is a bug to fix, not to retry
    reporter: [['list'], ['html', { open: 'never', outputFolder: 'report' }]],
    use: {
        baseURL: process.env.XGPU_BASE || 'http://127.0.0.1:58080',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
        viewport: { width: 1400, height: 900 },
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1400, height: 900 } } }],
});
