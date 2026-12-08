// roda uma vez antes dos fluxos: espera a API e restaura o seed
const { execSync } = require('child_process');
const path = require('path');
const { API } = require('../dados/api');

module.exports = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(API + '/api/saude')).ok) break;
    } catch (e) {
      // api ainda subindo
    }
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  if (process.env.SEM_SEED) return;
  execSync('docker compose exec -T api npm run seed', { cwd: path.resolve(__dirname, '../../..'), stdio: 'ignore' });
};
