const { get, post, patch, login, api } = require('./helpers/api');
const { fichaNova, contaNova } = require('./helpers/dados');

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

// datas no horario de Brasilia, formato AAAA-MM-DD
function diaBR(ms) {
  return new Date(ms - 3 * HORA).toISOString().slice(0, 10);
}

function mesPassado() {
  const d = new Date(Date.now() - 3 * HORA);
  const ini = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
  const fim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0));
  return { inicio: ini.toISOString().slice(0, 10), fim: fim.toISOString().slice(0, 10) };
}

const periodo = (p) => `inicio=${p.inicio}&fim=${p.fim}`;

// consultas do periodo contadas na mao, pelo dia de Brasilia
async function consultasDoPeriodo(p) {
  const r = await get('admin', '/api/consultas');
  expect(r.status).toBe(200);
  return r.body.filter((c) => {
    const dia = diaBR(new Date(c.inicio).getTime());
    return dia >= p.inicio && dia <= p.fim;
  });
}

const contar = (lista, status) => lista.filter((c) => c.status === status).length;

describe('RN16 - relatorio de consultas', () => {
  // CT-048
  test('total do mes passado bate com a contagem, com o ultimo dia (DEF-025)', async () => {
    const p = mesPassado();
    const lista = await consultasDoPeriodo(p);
    const r = await get('admin', '/api/relatorios/consultas?' + periodo(p));
    expect(r.status).toBe(200);
    expect(r.body.total).toBe(lista.length);
  });

  test('relatorio de um dia so traz as consultas desse dia (DEF-025)', async () => {
    const p = mesPassado();
    const lista = await consultasDoPeriodo(p);
    // primeiro dia do mes passado que teve consulta
    const dia = lista.map((c) => diaBR(new Date(c.inicio).getTime())).sort()[0];
    const doDia = lista.filter((c) => diaBR(new Date(c.inicio).getTime()) === dia);
    const r = await get('admin', `/api/relatorios/consultas?inicio=${dia}&fim=${dia}`);
    expect(r.status).toBe(200);
    expect(r.body.total).toBe(doDia.length);
  });

  test('contagem por status bate com as consultas do relatorio', async () => {
    const r = await get('admin', '/api/relatorios/consultas?' + periodo(mesPassado()));
    const lista = r.body.consultas;
    for (const st of ['REALIZADA', 'CANCELADA', 'FALTOU']) {
      expect(r.body.porStatus[st]).toBe(contar(lista, st));
    }
  });

  test('taxa de cancelamento = canceladas / total', async () => {
    const r = await get('admin', '/api/relatorios/consultas?' + periodo(mesPassado()));
    const { CANCELADA } = r.body.porStatus;
    expect(r.body.taxaCancelamento).toBeCloseTo(CANCELADA / r.body.total, 4);
  });

  test('taxa de faltas = faltas / (realizadas + faltas) (DEF-026)', async () => {
    const r = await get('admin', '/api/relatorios/consultas?' + periodo(mesPassado()));
    const { REALIZADA, FALTOU } = r.body.porStatus;
    expect(r.body.taxaFaltas).toBeCloseTo(FALTOU / (REALIZADA + FALTOU), 4);
  });

  test('fim antes do inicio e recusado', async () => {
    const r = await get('admin', '/api/relatorios/consultas?inicio=2026-11-30&fim=2026-11-01');
    expect(r.status).toBe(400);
  });
});

describe('RN17 - periodo do financeiro', () => {
  // CT-049 (valor limite 365 e 366 dias)
  const hoje = Date.now();

  test('365 dias e aceito', async () => {
    const r = await get('admin', `/api/relatorios/financeiro?inicio=${diaBR(hoje - 365 * DIA)}&fim=${diaBR(hoje)}`);
    expect(r.status).toBe(200);
  });

  test('366 dias e recusado (DEF-027)', async () => {
    const r = await get('admin', `/api/relatorios/financeiro?inicio=${diaBR(hoje - 366 * DIA)}&fim=${diaBR(hoje)}`);
    expect(r.status).toBe(400);
    expect(r.body.erro).toBe('Período máximo de 1 ano');
  });

  test('fim antes do inicio e recusado', async () => {
    const r = await get('admin', `/api/relatorios/financeiro?inicio=${diaBR(hoje)}&fim=${diaBR(hoje - 10 * DIA)}`);
    expect(r.status).toBe(400);
  });
});

function daqui(ms) {
  const t = new Date(Date.now() + ms - 3 * HORA);
  t.setUTCSeconds(0, 0);
  return t.toISOString().slice(0, 16) + ':00-03:00';
}

let crm = 80000 + Math.floor(Math.random() * 9000);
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
  const token = (await login(dados.email, dados.senha)).body.token;
  const comToken = (req, corpo) => req.set('Authorization', 'Bearer ' + token).send(corpo || {});
  return {
    id: r.body._id,
    nome: r.body.nome,
    patch: (rota) => comToken(api().patch(rota)),
    put: (rota, corpo) => comToken(api().put(rota), corpo),
  };
}

async function agendar(med, ms) {
  const pac = await post('joana', '/api/pacientes', fichaNova());
  const r = await post('joana', '/api/consultas', { pacienteId: pac.body._id, medicoId: med.id, inicio: daqui(ms), tipo: 'PRIMEIRA', motivo: 'teste' });
  expect(r.status).toBe(201);
  return r.body._id;
}

async function realizadaHoje(med) {
  const id = await agendar(med, 10 * MIN);
  await patch('joana', `/api/consultas/${id}/confirmar`);
  await med.patch(`/api/consultas/${id}/iniciar`);
  await med.put(`/api/consultas/${id}/prontuario`, { queixa: 'dor', anamnese: 'x', diagnostico: 'cefaleia', conduta: 'repouso', prescricao: [], atestadoDias: 0 });
  expect((await med.patch(`/api/consultas/${id}/finalizar`)).status).toBe(200);
}

// linha do medico no financeiro (ou zerada se ele nao aparecer)
async function financeiroDo(med, inicio, fim) {
  const r = await get('admin', `/api/relatorios/financeiro?inicio=${inicio}&fim=${fim}`);
  expect(r.status).toBe(200);
  return r.body.porMedico.find((m) => m.medico === med.nome) || { atendimentos: 0, receita: 0 };
}

describe('RN17 - numeros do financeiro', () => {
  // CT-050
  let fin;
  let realizadas;

  beforeAll(async () => {
    const p = mesPassado();
    fin = (await get('admin', '/api/relatorios/financeiro?' + periodo(p))).body;
    realizadas = (await consultasDoPeriodo(p)).filter((c) => c.status === 'REALIZADA');
  });

  test('atendimentos = quantidade de realizadas (DEF-025, DEF-028)', () => {
    expect(fin.atendimentos).toBe(realizadas.length);
  });

  test('receita = soma das realizadas (DEF-025, DEF-028)', () => {
    const soma = realizadas.reduce((t, c) => t + c.valor, 0);
    expect(fin.receita).toBe(soma);
  });

  test('ticket medio = receita / atendimentos', () => {
    expect(fin.ticketMedio).toBeCloseTo(fin.receita / fin.atendimentos, 2);
  });

  test('quebras por medico e por convenio somam o total', () => {
    for (const quebra of [fin.porMedico, fin.porConvenio]) {
      expect(quebra.reduce((t, x) => t + x.receita, 0)).toBe(fin.receita);
      expect(quebra.reduce((t, x) => t + x.atendimentos, 0)).toBe(fin.atendimentos);
    }
  });
});

describe('RN17 - o que entra no financeiro', () => {
  // CT-050 com dados proprios: um medico novo com consultas de hoje e amanha
  test('realizada entra com o valor dela', async () => {
    const med = await medicoNovo();
    await realizadaHoje(med);
    const linha = await financeiroDo(med, diaBR(Date.now()), diaBR(Date.now() + 2 * DIA));
    expect(linha.atendimentos).toBe(1);
    expect(linha.receita).toBe(200);
  });

  test('consulta cancelada nao entra (DEF-028)', async () => {
    const med = await medicoNovo();
    const id = await agendar(med, DIA);
    await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'teste' });
    const linha = await financeiroDo(med, diaBR(Date.now()), diaBR(Date.now() + 2 * DIA));
    expect(linha.atendimentos).toBe(0);
    expect(linha.receita).toBe(0);
  });

  test('periodo de um dia so inclui o proprio dia (DEF-025)', async () => {
    const med = await medicoNovo();
    await realizadaHoje(med);
    const hoje = diaBR(Date.now());
    const linha = await financeiroDo(med, hoje, hoje);
    expect(linha.atendimentos).toBe(1);
  });
});
