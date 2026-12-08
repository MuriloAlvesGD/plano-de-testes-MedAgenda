class ConsultaDetalhePage {
  constructor(page) {
    this.page = page;
    this.titulo = page.getByRole('heading', { name: /^Consulta de/ });
    this.horario = page.getByText(/até \d{2}:\d{2}$/);
  }

  idDaUrl() {
    return this.page.url().split('/').pop();
  }

  situacao(texto) {
    return this.page.getByRole('main').getByText(texto, { exact: true }).first();
  }

  async confirmar() {
    await this.page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  }

  async cancelar(motivo) {
    await this.page.getByRole('button', { name: 'Cancelar consulta' }).click();
    await this.page.getByLabel('Motivo do cancelamento').fill(motivo);
    await this.page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
  }
}

module.exports = { ConsultaDetalhePage };
