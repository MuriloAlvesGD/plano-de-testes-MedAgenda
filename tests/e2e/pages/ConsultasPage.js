class ConsultasPage {
  constructor(page) {
    this.page = page;
  }

  async abrir(menu = 'Minhas consultas') {
    await this.page.getByRole('link', { name: menu, exact: true }).click();
  }

  // linha da tabela de uma consulta, achada pelo nome do medico
  linhaDo(medico) {
    return this.page.getByRole('row').filter({ hasText: medico });
  }
}

module.exports = { ConsultasPage };
