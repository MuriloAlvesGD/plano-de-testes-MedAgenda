// fluxo 2 do plano: recepcao agenda para um paciente e confirma
const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { NovaConsultaPage } = require('../pages/NovaConsultaPage');
const { ConsultaDetalhePage } = require('../pages/ConsultaDetalhePage');
const { SEED, criarMedico, criarFicha, consulta, diaDaqui } = require('../dados/api');

test.describe('Fluxo 2 - recepcao agenda e confirma', () => {
  test('joana agenda para uma ficha e confirma a consulta', async ({ page }) => {
    const medico = await criarMedico();
    const ficha = await criarFicha();
    const data = diaDaqui(2);
    const [ano, mes, dia] = data.split('-');

    await new LoginPage(page).entrarCom(...SEED.joana);
    const nova = new NovaConsultaPage(page);
    await nova.abrir();
    await nova.agendar({ pacienteId: ficha._id, medicoId: medico.id, data, hora: '14:30' });

    const detalhe = new ConsultaDetalhePage(page);
    await expect(detalhe.titulo).toHaveText(`Consulta de ${dia}/${mes}/${ano}, 14:30`);
    await expect(page.getByRole('main')).toContainText(ficha.nome);
    await expect(detalhe.situacao('Agendada')).toBeVisible();

    await detalhe.confirmar();
    await expect(detalhe.situacao('Confirmada')).toBeVisible();
    expect((await consulta(detalhe.idDaUrl())).status).toBe('CONFIRMADA');
  });
});
