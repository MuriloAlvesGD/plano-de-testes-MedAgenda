const { api, post, patch, login } = require('./helpers/api');
const { fichaNova, contaNova } = require('./helpers/dados');

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

function daqui(ms) {
  const t = new Date(Date.now() + ms - 3 * HORA);
  t.setUTCSeconds(0, 0);
  return t.toISOString().slice(0, 16) + ':00-03:00';
}

function comToken(token) {
  const auth = (req) => req.set('Authorization', 'Bearer ' + token);
  return {
    get: (rota) => auth(api().get(rota)),
    patch: (rota) => auth(api().patch(rota)).send({}),
  };
}

let crm = 90000 + Math.floor(Math.random() * 9000);
async function medicoNovo() {
  crm++;
  const agenda = [];
  for (let dia = 0; dia <= 6; dia++) agenda.push({ diaSemana: dia, inicio: '00:00', fim: '23:59' });
  const dados = contaNova('MEDICO', {
    crm: 'CRM/PB ' + crm,
    especialidade: 'Clinica Geral',
    valorConsulta: 200,
    duracaoConsulta: 15,
    agenda,
  });
  const r = await post('admin', '/api/usuarios', dados);
  expect(r.status).toBe(201);
  return { id: r.body._id, api: comToken((await login(dados.email, dados.senha)).body.token) };
}

async function pacienteComConta() {
  const ficha = await post('joana', '/api/pacientes', fichaNova());
  const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
  await post('admin', '/api/usuarios', dados);
  return { id: ficha.body._id, api: comToken((await login(dados.email, dados.senha)).body.token) };
}

async function agendar(pac, med, ms) {
  const r = await post('joana', '/api/consultas', { pacienteId: pac.id, medicoId: med.id, inicio: daqui(ms), tipo: 'PRIMEIRA', motivo: 'teste' });
  expect(r.status).toBe(201);
  return r.body._id;
}

const titulos = async (quem) => (await quem.api.get('/api/notificacoes')).body.map((n) => n.titulo).sort();
const naoLidas = async (quem) => (await quem.api.get('/api/notificacoes/contagem')).body.naoLidas;

describe('RN15 - quem recebe cada notificacao', () => {
  // CT-046
  test('agendar, confirmar e cancelar avisam paciente e medico', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const id = await agendar(pac, med, 3 * DIA);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'medico viajou' });

    expect(await titulos(pac)).toEqual(['Consulta agendada', 'Consulta cancelada', 'Consulta confirmada']);
    expect(await titulos(med)).toEqual(['Consulta cancelada', 'Nova consulta na agenda']);
  });

  test('notificacao traz a data da consulta no formato dd/mm/aaaa hh:mm (DEF-021)', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    await agendar(pac, med, 3 * DIA);
    const [n] = (await pac.api.get('/api/notificacoes')).body;
    expect(n.mensagem).toMatch(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/);
  });

  test('um paciente nao recebe notificacao da consulta de outro', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const outro = await pacienteComConta();
    await agendar(pac, med, 3 * DIA);
    expect(await titulos(outro)).toEqual([]);
  });
});

describe('RN15 - marcar como lida', () => {
  // CT-047
  async function comTresNaoLidas() {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const id = await agendar(pac, med, 3 * DIA);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'teste' });
    expect(await naoLidas(pac)).toBe(3);
    return pac;
  }

  test('marcar uma tira 1 do contador', async () => {
    const pac = await comTresNaoLidas();
    const [n] = (await pac.api.get('/api/notificacoes')).body;
    expect((await pac.api.patch(`/api/notificacoes/${n._id}/lida`)).status).toBe(200);
    expect(await naoLidas(pac)).toBe(2);
  });

  test('marcar todas zera o contador e a lista', async () => {
    const pac = await comTresNaoLidas();
    expect((await pac.api.patch('/api/notificacoes/lidas')).status).toBe(200);
    expect(await naoLidas(pac)).toBe(0);
    const lista = (await pac.api.get('/api/notificacoes')).body;
    expect(lista.filter((n) => !n.lida)).toEqual([]);
  });

  test('marcar todas com muitas notificacoes (ana do seed) (DEF-029)', async () => {
    const ana = comToken((await login('ana.souza@email.dev', 'Paciente@2026')).body.token);
    await ana.patch('/api/notificacoes/lidas');
    expect((await ana.get('/api/notificacoes/contagem')).body.naoLidas).toBe(0);
  });

  test('paciente nao marca notificacao de outro', async () => {
    const pac = await comTresNaoLidas();
    const outro = await pacienteComConta();
    const [n] = (await pac.api.get('/api/notificacoes')).body;
    expect((await outro.api.patch(`/api/notificacoes/${n._id}/lida`)).status).toBe(404);
    expect(await naoLidas(pac)).toBe(3);
  });
});

describe('RN15 - lembrete de 24 horas', () => {
  // CT-046 passo 5: o lembrete sai por uma rotina que roda de tempos em tempos
  // (nas sondas chegou entre 2 e 4 min), entao espera ate 6 min uma vez so
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const lembretes = async (quem) => (await quem.api.get('/api/notificacoes')).body.filter((n) => n.tipo === 'LEMBRETE');
  let ativo;
  let cancelou;

  beforeAll(async () => {
    const med = await medicoNovo();
    ativo = await pacienteComConta();
    cancelou = await pacienteComConta();
    await agendar(ativo, med, 23 * HORA);
    const id = await agendar(cancelou, med, 23 * HORA + 30 * MIN);
    await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'teste' });
    const fim = Date.now() + 6 * MIN;
    while ((await lembretes(ativo)).length === 0 && Date.now() < fim) await esperar(10000);
  }, 7 * MIN);

  test('consulta nas proximas 24h recebe um lembrete', async () => {
    expect(await lembretes(ativo)).toHaveLength(1);
  });

  test('consulta cancelada nao recebe lembrete (DEF-032)', async () => {
    expect(await lembretes(cancelou)).toHaveLength(0);
  });
});
