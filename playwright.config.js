// Configuration des tests automatiques de BatiDoc.
//  - « hors-ligne » : rapides, sans Internet ni compte. Lancés par `npm test`.
//  - « parcours »   : vrais parcours sur la base Supabase, avec des comptes de test
//                     jetables supprimés à la fin. Lancés par `npm run test:complet`.
const { defineConfig, devices } = require('@playwright/test');
module.exports = defineConfig({
  testDir: 'tests',
  timeout: 90_000,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:8765/', ...devices['iPhone 13'], browserName: 'chromium', trace: 'off', serviceWorkers: 'block' },
  webServer: { command: 'node tests/serveur.js', url: 'http://localhost:8765/', reuseExistingServer: true },
  projects: [
    { name: 'hors-ligne', testMatch: /hors-ligne\.spec\.js/ },
    { name: 'parcours', testMatch: /parcours\.spec\.js/ },
  ],
});
