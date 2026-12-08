// fluxo 1 do plano: paciente agenda e cancela pelo portal
const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { NovaConsultaPage } = require('../pages/NovaConsultaPage');
const { ConsultasPage } = require('../pages/ConsultasPage');
const { ConsultaDetalhePage } = require('../pages/ConsultaDetalhePage');
const { criarMedico, criarPacienteComConta, consulta, diaDaqui } = require('../dados/api');

test.describe('Fluxo 1 - paciente agenda e cancela', () => {
  let medico;
  let paciente;
  const data = diaDaqui(3);
  const [ano, mes, dia] = data.split('-');

  test.beforeEach(async ({ page }) => {
    medico = await criarMedico();
    paciente = await criarPacienteComConta();
    await new LoginPage(page).entrarCom(paciente.email, paciente.senha);
  });

  test('agenda pelo portal e depois cancela com motivo', async ({ page }) => {
    const nova = new NovaConsultaPage(page);
    await nova.abrir();
    await nova.agendar({ medicoId: medico.id, data, hora: '10:00' });

    const detalhe = new ConsultaDetalhePage(page);
    await expect(detalhe.titulo).toHaveText(`Consulta de ${dia}/${mes}/${ano}, 10:00`);
    await expect(detalhe.situacao('Agendada')).toBeVisible();

    await detalhe.cancelar('nao vou poder ir');
    await expect(detalhe.situacao('Cancelada')).toBeVisible();
    const c = await consulta(detalhe.idDaUrl());
    expect(c.status).toBe('CANCELADA');
    expect(c.motivoCancelamento).toBe('nao vou poder ir');
  });

  test('consulta agendada aparece em Minhas consultas com o horario certo (DEF-034)', async ({ page }) => {
    const nova = new NovaConsultaPage(page);
    await nova.abrir();
    await nova.agendar({ medicoId: medico.id, data, hora: '10:00' });
    await expect(new ConsultaDetalhePage(page).titulo).toBeVisible();

    const lista = new ConsultasPage(page);
    await lista.abrir('Minhas consultas');
    await expect(lista.linhaDo(medico.nome)).toContainText(`${dia}/${mes}/${ano} 10:00`);
  });
});
