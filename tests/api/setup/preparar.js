// roda uma vez antes da suite: espera a API subir e restaura os dados do seed
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const BASE = process.env.API_URL || 'http://localhost:3000';
const raiz = path.resolve(__dirname, '../../..');

async function esperarApi() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE + '/api/saude');
      if (r.ok) return;
    } catch (e) {
      // api ainda subindo
    }
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  throw new Error('API nao respondeu em ' + BASE + '/api/saude');
}

module.exports = async () => {
  // o jest nao cria a pasta do --outputFile
  fs.mkdirSync(path.join(__dirname, '../reports'), { recursive: true });
  await esperarApi();
  if (process.env.SEM_SEED) return;
  execSync('docker compose exec -T api npm run seed', { cwd: raiz, stdio: 'ignore' });
};
