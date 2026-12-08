class RelatoriosPage {
  constructor(page) {
    this.page = page;
  }

  async abrir() {
    await this.page.getByRole('link', { name: 'Relatórios' }).click();
  }

  async aba(nome) {
    await this.page.getByRole('tab', { name: nome }).click();
  }

  async filtrar(inicio, fim) {
    await this.page.getByLabel('De').fill(inicio);
    await this.page.getByLabel('Até').fill(fim);
    await this.page.getByRole('button', { name: 'Aplicar' }).click();
  }

  async exportar() {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.page.getByRole('button', { name: 'Exportar PDF' }).click(),
    ]);
    return download;
  }
}

module.exports = { RelatoriosPage };
