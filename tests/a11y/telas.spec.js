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

// paciente novo, sem nenhuma notificacao: o sino fica so com o icone
test.describe('paciente sem notificacoes', () => {
  const API = process.env.API_URL || 'http://localhost:3000';
  const chamar = async (rota, token, corpo) => {
    const r = await fetch(API + rota, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(corpo),
    });
    return r.json();
  };

  test('sino tem nome acessivel sem notificacao nova (DEF-035)', async ({ page }) => {
    const id = Date.now().toString(36);
    const joana = (await chamar('/api/auth/login', null, { email: 'joana.lima@medagenda.dev', senha: 'Secretaria@2026' })).token;
    const admin = (await chamar('/api/auth/login', null, { email: 'admin@medagenda.dev', senha: 'Admin@2026' })).token;
    const n = String(Date.now()).slice(-9).padStart(9, '1').split('').map(Number);
    const dig = (b) => { let s = 0; b.forEach((x, i) => { s += x * (b.length + 1 - i); }); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    n.push(dig(n)); n.push(dig(n));
    const c = n.join('');
    const ficha = await chamar('/api/pacientes', joana, {
      nome: 'Paciente A11y ' + id, cpf: `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`, dataNascimento: '1990-05-10', telefone: '(83) 99999-1234',
    });
    const email = `paciente.a11y.${id}@medagenda.dev`;
    await chamar('/api/usuarios', admin, { nome: ficha.nome, email, telefone: '(83) 99999-1234', senha: 'Teste1234', perfil: 'PACIENTE', pacienteId: ficha._id });

    await page.goto('/login');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill('Teste1234');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(await analisar(page, 'inicio-sem-notificacao')).toEqual([]);
  });
});
