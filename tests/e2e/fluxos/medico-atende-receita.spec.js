// fluxo 3 do plano: medico atende e emite a receita
const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { ConsultaDetalhePage } = require('../pages/ConsultaDetalhePage');
const { criarMedico, criarFicha, consultaConfirmadaHoje, consulta } = require('../dados/api');

test.describe('Fluxo 3 - medico atende e emite receita', () => {
  test('inicia, registra o prontuario, finaliza e baixa a receita', async ({ page }) => {
    const medico = await criarMedico();
    const ficha = await criarFicha();
    const c = await consultaConfirmadaHoje(medico.id, ficha._id);

    await new LoginPage(page).entrarCom(medico.email, medico.senha);
    await page.goto('/consultas/' + c._id);
    const detalhe = new ConsultaDetalhePage(page);
    await expect(detalhe.situacao('Confirmada')).toBeVisible();

    await detalhe.iniciar();
    await expect(detalhe.situacao('Em atendimento')).toBeVisible();
    await detalhe.registrarProntuario({
      queixa: 'dor de cabeca',
      anamnese: 'ha dois dias',
      diagnostico: 'cefaleia',
      conduta: 'repouso e hidratacao',
      atestadoDias: 1,
      prescricao: [{ medicamento: 'Dipirona 500 mg', posologia: '1 comprimido de 6 em 6 horas' }],
    });
    await detalhe.finalizar();
    await expect(detalhe.situacao('Realizada')).toBeVisible();

    const receita = await detalhe.baixar('Receita (PDF)');
    expect(receita.suggestedFilename()).toBe('receita.pdf');
    expect(fs.readFileSync(await receita.path()).subarray(0, 4).toString()).toBe('%PDF');

    const salvo = await consulta(c._id);
    expect(salvo.status).toBe('REALIZADA');
    expect(salvo.prontuario.prescricao[0].medicamento).toBe('Dipirona 500 mg');
  });
});
