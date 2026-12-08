const { defineConfig } = require('@playwright/test');

// RNF04: axe-core nas 4 telas do plano (login, agendar, notificacoes, assistente)
module.exports = defineConfig({
  testDir: '.',
  testMatch: '*.spec.js',
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'reports/html' }]],
  use: {
    baseURL: process.env.WEB_URL || 'http://localhost:8080',
    viewport: { width: 1280, height: 800 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
