const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
    testDir: 'tests',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    use: { ...devices['Desktop Chrome'], trace: 'retain-on-failure' },
});
