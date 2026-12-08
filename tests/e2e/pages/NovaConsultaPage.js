class NovaConsultaPage {
  constructor(page) {
    this.page = page;
    this.paciente = page.getByLabel('Paciente', { exact: true });
    this.medico = page.getByLabel('Médico');
    this.data = page.getByLabel('Data');
    this.tipo = page.getByLabel('Tipo');
    this.motivo = page.getByLabel('Motivo da consulta');
    this.horarios = page.getByRole('group', { name: 'Horários livres' });
    this.confirmar = page.getByRole('button', { name: 'Confirmar agendamento' });
  }

  async abrir() {
    await this.page.getByRole('link', { name: 'Agendar consulta' }).first().click();
  }

  // paciente so e escolhido pela recepcao; no portal o campo nao existe
  async agendar({ pacienteId, medicoId, data, hora, motivo = 'consulta pelo e2e' }) {
    if (pacienteId) await this.paciente.selectOption(pacienteId);
    await this.medico.selectOption(medicoId);
    await this.data.fill(data);
    await this.motivo.fill(motivo);
    await this.horarios.getByRole('button', { name: hora, exact: true }).click();
    await this.confirmar.click();
  }
}

module.exports = { NovaConsultaPage };
