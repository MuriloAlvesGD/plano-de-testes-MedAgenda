const { api, post, patch, login } = require('./helpers/api');
const { fichaNova, contaNova } = require('./helpers/dados');

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

// "agora + ms" no formato que a api recebe, em horario de Brasilia
function daqui(ms) {
  const t = new Date(Date.now() + ms - 3 * HORA);
  t.setUTCSeconds(0, 0);
  return t.toISOString().slice(0, 16) + ':00-03:00';
}

function comToken(token) {
  const auth = (req) => req.set('Authorization', 'Bearer ' + token);
  return {
    get: (rota) => auth(api().get(rota)),
    post: (rota, corpo) => auth(api().post(rota)).send(corpo),
    patch: (rota, corpo) => auth(api().patch(rota)).send(corpo || {}),
    put: (rota, corpo) => auth(api().put(rota)).send(corpo),
  };
}

// medico que atende todos os dias o dia inteiro, pra regra de 2h e retorno
// nao dependerem do horario em que o teste roda
let crm = 40000 + Math.floor(Math.random() * 9000);
async function medicoNovo(valorConsulta = 200) {
  crm++;
  const agenda = [];
  for (let dia = 0; dia <= 6; dia++) agenda.push({ diaSemana: dia, inicio: '00:00', fim: '23:59' });
  const dados = contaNova('MEDICO', {
    crm: 'CRM/PB ' + crm,
    especialidade: 'Clinica Geral',
    valorConsulta,
    duracaoConsulta: 15,
    agenda,
  });
  const r = await post('admin', '/api/usuarios', dados);
  expect(r.status).toBe(201);
  const l = await login(dados.email, dados.senha);
  return { id: r.body._id, api: comToken(l.body.token) };
}

async function fichaComConta() {
  const ficha = await post('joana', '/api/pacientes', fichaNova());
  const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
  const r = await post('admin', '/api/usuarios', dados);
  expect(r.status).toBe(201);
  const l = await login(dados.email, dados.senha);
  return { id: ficha.body._id, api: comToken(l.body.token) };
}

async function fichaSemConta() {
  const r = await post('joana', '/api/pacientes', fichaNova());
  expect(r.status).toBe(201);
  return r.body._id;
}

function agendar(pacienteId, medicoId, inicio, tipo = 'PRIMEIRA') {
  return post('joana', '/api/consultas', { pacienteId, medicoId, inicio, tipo, motivo: 'teste' });
}

// faz uma consulta de hoje passar por todo o ciclo ate ficar Realizada
async function consultaRealizada(pacienteId, medico) {
  const c = await agendar(pacienteId, medico.id, daqui(10 * MIN));
  expect(c.status).toBe(201);
  const id = c.body._id;
  expect((await patch('joana', `/api/consultas/${id}/confirmar`)).status).toBe(200);
  expect((await medico.api.patch(`/api/consultas/${id}/iniciar`)).status).toBe(200);
  const pront = await medico.api.put(`/api/consultas/${id}/prontuario`, {
    queixa: 'dor de cabeca',
    anamnese: 'ha dois dias',
    diagnostico: 'cefaleia',
    conduta: 'repouso',
    prescricao: [],
    atestadoDias: 0,
  });
  expect(pront.status).toBe(200);
  const fim = await medico.api.patch(`/api/consultas/${id}/finalizar`);
  expect(fim.body.status).toBe('REALIZADA');
  return new Date(fim.body.inicio).getTime() - Date.now();
}

describe('RF06 - paciente agenda pelo portal', () => {
  // CT-025
  test('paciente agenda para si', async () => {
    const med = await medicoNovo();
    const pac = await fichaComConta();
    const r = await pac.api.post('/api/consultas', { medicoId: med.id, inicio: daqui(3 * HORA), tipo: 'PRIMEIRA', motivo: 'teste' });
    expect(r.status).toBe(201);
    expect(r.body.paciente._id).toBe(pac.id);
  });

  test('pacienteId de outra pessoa e ignorado', async () => {
    const med = await medicoNovo();
    const pac = await fichaComConta();
    const outro = await fichaSemConta();
    const r = await pac.api.post('/api/consultas', { pacienteId: outro, medicoId: med.id, inicio: daqui(4 * HORA), tipo: 'PRIMEIRA', motivo: 'teste' });
    // pode recusar ou criar para ele mesmo, nunca para o outro paciente
    if (r.status === 201) expect(r.body.paciente._id).toBe(pac.id);
    else expect([403, 422]).toContain(r.status);
  });
});

describe('RN08 - 2 horas de antecedencia no portal', () => {
  // CT-026 (valor limite)
  test('portal com 1h59 de antecedencia e recusado (DEF-012)', async () => {
    const med = await medicoNovo();
    const pac = await fichaComConta();
    const r = await pac.api.post('/api/consultas', { medicoId: med.id, inicio: daqui(119 * MIN), tipo: 'PRIMEIRA', motivo: 'teste' });
    expect(r.status).toBe(422);
  });

  test('portal com 2h01 de antecedencia e aceito', async () => {
    const med = await medicoNovo();
    const pac = await fichaComConta();
    const r = await pac.api.post('/api/consultas', { medicoId: med.id, inicio: daqui(122 * MIN), tipo: 'PRIMEIRA', motivo: 'teste' });
    expect(r.status).toBe(201);
  });

  test('recepcao nao tem a restricao de 2h', async () => {
    const med = await medicoNovo();
    const r = await agendar(await fichaSemConta(), med.id, daqui(1 * HORA));
    expect(r.status).toBe(201);
  });
});

describe('RN09 - no maximo 3 consultas futuras', () => {
  // CT-027 (valor limite 3 e 4)
  async function tresConsultas(pacienteId, med) {
    const ids = [];
    for (let i = 1; i <= 3; i++) {
      const r = await agendar(pacienteId, med.id, daqui(i * DIA + HORA));
      expect(r.status).toBe(201);
      ids.push(r.body._id);
    }
    return ids;
  }

  test('recepcao nao agenda a 4a consulta', async () => {
    const med = await medicoNovo();
    const pac = await fichaSemConta();
    await tresConsultas(pac, med);
    const r = await agendar(pac, med.id, daqui(5 * DIA));
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('O paciente já tem 3 consultas futuras');
  });

  test('paciente nao agenda a 4a consulta pelo portal', async () => {
    const med = await medicoNovo();
    const pac = await fichaComConta();
    await tresConsultas(pac.id, med);
    const r = await pac.api.post('/api/consultas', { medicoId: med.id, inicio: daqui(5 * DIA), tipo: 'PRIMEIRA', motivo: 'teste' });
    expect(r.status).toBe(422);
  });

  test('consulta confirmada tambem conta no limite (DEF-013)', async () => {
    const med = await medicoNovo();
    const pac = await fichaSemConta();
    const ids = await tresConsultas(pac, med);
    await patch('joana', `/api/consultas/${ids[0]}/confirmar`);
    const r = await agendar(pac, med.id, daqui(5 * DIA));
    expect(r.status).toBe(422);
  });

  test('depois de cancelar uma, volta a agendar', async () => {
    const med = await medicoNovo();
    const pac = await fichaSemConta();
    const ids = await tresConsultas(pac, med);
    await patch('joana', `/api/consultas/${ids[2]}/cancelar`, { motivo: 'teste' });
    const r = await agendar(pac, med.id, daqui(5 * DIA));
    expect(r.status).toBe(201);
  });
});

describe('RN10 - retorno gratuito', () => {
  // CT-028 (tabela de decisao 2)
  test('R3: retorno sem nenhuma consulta com o medico e recusado', async () => {
    const med = await medicoNovo();
    const r = await agendar(await fichaSemConta(), med.id, daqui(2 * DIA), 'RETORNO');
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('Retorno exige consulta realizada com o mesmo médico nos últimos 30 dias');
  });

  test('R4: realizada so com outro medico nao vale', async () => {
    const medA = await medicoNovo();
    const medB = await medicoNovo();
    const pac = await fichaSemConta();
    await consultaRealizada(pac, medA);
    const r = await agendar(pac, medB.id, daqui(2 * DIA), 'RETORNO');
    expect(r.status).toBe(422);
  });

  test('R1: retorno com realizada recente sai de graca', async () => {
    const med = await medicoNovo();
    const pac = await fichaSemConta();
    await consultaRealizada(pac, med);
    const r = await agendar(pac, med.id, daqui(7 * DIA), 'RETORNO');
    expect(r.status).toBe(201);
    expect(r.body.valor).toBe(0);
  });

  test('consulta so agendada nao libera retorno (DEF-014)', async () => {
    const med = await medicoNovo();
    const pac = await fichaSemConta();
    const primeira = await agendar(pac, med.id, daqui(5 * DIA));
    expect(primeira.status).toBe(201);
    const r = await agendar(pac, med.id, daqui(10 * DIA), 'RETORNO');
    expect(r.status).toBe(422);
  });

  // CT-029 (valor limite 29, 30 e 31 dias)
  test.each([
    [29, 201],
    [30, 201],
    [31, 422],
  ])('retorno %i dias depois da realizada -> %i', async (dias, status) => {
    const med = await medicoNovo();
    const pac = await fichaSemConta();
    const desloc = await consultaRealizada(pac, med);
    const r = await agendar(pac, med.id, daqui(desloc + dias * DIA), 'RETORNO');
    expect(r.status).toBe(status);
    if (status === 201) expect(r.body.valor).toBe(0);
  });

  test('primeira consulta de paciente particular cobra o valor do medico', async () => {
    const med = await medicoNovo(350);
    const r = await agendar(await fichaSemConta(), med.id, daqui(5 * DIA));
    expect(r.status).toBe(201);
    expect(r.body.valor).toBe(350);
  });
});
