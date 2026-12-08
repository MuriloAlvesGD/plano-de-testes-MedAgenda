// fluxo 4 do plano: admin cria uma conta de acesso
const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { UsuarioFormPage } = require('../pages/UsuarioFormPage');
const { SEED, sufixo } = require('../dados/api');

test.describe('Fluxo 4 - admin cria conta', () => {
  test('admin cria uma secretaria e ela consegue entrar', async ({ page }) => {
    const nova = {
      perfil: 'SECRETARIA',
      nome: 'Secretaria E2E ' + sufixo(),
      email: `secretaria.e2e.${sufixo()}@medagenda.dev`,
      telefone: '(83) 98888-7777',
      senha: 'Nova12345',
    };
    const login = new LoginPage(page);
    await login.entrarCom(...SEED.admin);

    const form = new UsuarioFormPage(page);
    await form.abrirNova();
    await form.criar(nova);
    await expect(page).toHaveURL(/\/usuarios$/);
    await expect(page.getByRole('row').filter({ hasText: nova.email })).toBeVisible();

    await login.sair();
    await login.entrarCom(nova.email, nova.senha);
    await expect(page.getByRole('banner')).toContainText(nova.nome);
    await expect(page.getByRole('link', { name: 'Agendar consulta' }).first()).toBeVisible();
  });
});
