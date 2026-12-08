// fluxo 5 do plano: exportacao de relatorio em pdf
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { RelatoriosPage } = require('../pages/RelatoriosPage');
const { SEED } = require('../dados/api');

// primeiro e ultimo dia do mes passado
function mesPassado() {
  const d = new Date(Date.now() - 3 * 3600 * 1000);
  const ini = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
  const fim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0));
  return [ini.toISOString().slice(0, 10), fim.toISOString().slice(0, 10)];
}

test.describe('Fluxo 5 - exportacao de relatorio', () => {
  for (const aba of ['Consultas', 'Financeiro']) {
    test(`admin exporta o relatorio de ${aba.toLowerCase()} do mes passado`, async ({ page }) => {
      const [inicio, fim] = mesPassado();
      await new LoginPage(page).entrarCom(...SEED.admin);
      const rel = new RelatoriosPage(page);
      await rel.abrir();
      await rel.aba(aba);
      await rel.filtrar(inicio, fim);

      const pdf = await rel.exportar();
      expect(pdf.suggestedFilename()).toBe(`relatorio-${aba.toLowerCase()}-${inicio}-a-${fim}.pdf`);
      expect(fs.readFileSync(await pdf.path()).subarray(0, 4).toString()).toBe('%PDF');
    });
  }
});
