class UsuarioFormPage {
  constructor(page) {
    this.page = page;
  }

  async abrirNova() {
    await this.page.getByRole('link', { name: 'Usuários' }).click();
    await this.page.getByRole('link', { name: '+ Nova conta' }).click();
  }

  async criar({ perfil, nome, email, telefone, senha }) {
    await this.page.getByLabel('Perfil').selectOption(perfil);
    await this.page.getByLabel('Nome').fill(nome);
    await this.page.getByLabel('E-mail (login)').fill(email);
    await this.page.getByLabel('Telefone').fill(telefone);
    await this.page.getByLabel('Senha inicial').fill(senha);
    await this.page.getByRole('button', { name: 'Criar conta' }).click();
  }
}

module.exports = { UsuarioFormPage };
