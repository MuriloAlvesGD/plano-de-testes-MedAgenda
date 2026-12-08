const { defineConfig } = require('@playwright/test');

// fluxos obrigatorios do plano (secao 4.3): chromium em 1280 px
module.exports = defineConfig({
  testDir: './fluxos',
  globalSetup: require.resolve('./setup/preparar.js'),
  workers: 1,
  timeout: 60 * 1000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'reports/html' }]],
  use: {
    baseURL: process.env.WEB_URL || 'http://localhost:8080',
    viewport: { width: 1280, height: 800 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
