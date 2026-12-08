const { expect } = require('@playwright/test');

class LoginPage {
  constructor(page) {
    this.page = page;
    this.email = page.getByLabel('E-mail');
    this.senha = page.getByLabel('Senha');
    this.entrar = page.getByRole('button', { name: 'Entrar' });
  }

  async abrir() {
    await this.page.goto('/login');
  }

  async entrarCom(email, senha) {
    await this.abrir();
    await this.email.fill(email);
    await this.senha.fill(senha);
    await this.entrar.click();
    // depois do login o sistema vai para a tela inicial
    await expect(this.page).toHaveURL(/\/$/);
  }

  async sair() {
    await this.page.getByRole('button', { name: 'Sair' }).click();
    await expect(this.page).toHaveURL(/\/login$/);
  }
}

module.exports = { LoginPage };
