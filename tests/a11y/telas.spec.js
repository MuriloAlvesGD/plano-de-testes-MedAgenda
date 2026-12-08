const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

// regras do WCAG 2.1 nivel A e AA
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function analisar(page, nome) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  // resumo no anexo do relatorio para servir de evidencia
  const resumo = r.violations.map((v) => `${v.id} (${v.impact}): ${v.help} - ${v.nodes.length} elemento(s)`);
  await test.info().attach(`axe-${nome}.txt`, { body: resumo.join('\n') || 'sem violacoes', contentType: 'text/plain' });
  return r.violations;
}

async function entrar(page) {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('ana.souza@email.dev');
  await page.getByLabel('Senha').fill('Paciente@2026');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test('tela de login', async ({ page }) => {
  await page.goto('/login');
  expect(await analisar(page, 'login')).toEqual([]);
});

test.describe('telas do paciente', () => {
  test.beforeEach(async ({ page }) => {
    await entrar(page);
  });

  test('agendar consulta', async ({ page }) => {
    await page.getByRole('link', { name: 'Agendar consulta' }).first().click();
    await expect(page.getByRole('heading', { name: 'Agendar consulta' })).toBeVisible();
    expect(await analisar(page, 'agendar')).toEqual([]);
  });

  test('notificacoes', async ({ page }) => {
    await page.goto('/notificacoes');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await analisar(page, 'notificacoes')).toEqual([]);
  });

  test('assistente virtual', async ({ page }) => {
    await page.getByRole('link', { name: 'Assistente virtual' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await analisar(page, 'assistente')).toEqual([]);
  });
});
