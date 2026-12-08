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

  async iniciar() {
    await this.page.getByRole('button', { name: 'Iniciar atendimento' }).click();
  }

  async registrarProntuario({ queixa, anamnese, diagnostico, conduta, atestadoDias, prescricao = [] }) {
    await this.page.getByLabel('Queixa principal').fill(queixa);
    await this.page.getByLabel('Anamnese').fill(anamnese);
    await this.page.getByLabel('Diagnóstico').fill(diagnostico);
    await this.page.getByLabel('Dias de atestado').fill(String(atestadoDias));
    await this.page.getByLabel('Conduta').fill(conduta);
    for (let i = 0; i < prescricao.length; i++) {
      await this.page.getByRole('button', { name: '+ Medicamento' }).click();
      await this.page.getByLabel(`Medicamento ${i + 1}`).fill(prescricao[i].medicamento);
      await this.page.getByLabel(`Posologia ${i + 1}`).fill(prescricao[i].posologia);
    }
    await this.page.getByRole('button', { name: 'Salvar prontuário' }).click();
    await this.page.getByText('Prontuário salvo.').waitFor();
  }

  async finalizar() {
    await this.page.getByRole('button', { name: 'Finalizar atendimento' }).click();
  }

  // clica no botao do pdf e devolve o arquivo baixado
  async baixar(botao) {
    const [download] = await Promise.all([
      this.page.waitForEvent('download'),
      this.page.getByRole('button', { name: botao }).click(),
    ]);
    return download;
  }

  async cancelar(motivo) {
    await this.page.getByRole('button', { name: 'Cancelar consulta' }).click();
    await this.page.getByLabel('Motivo do cancelamento').fill(motivo);
    await this.page.getByRole('button', { name: 'Confirmar cancelamento' }).click();
  }
}

module.exports = { ConsultaDetalhePage };
