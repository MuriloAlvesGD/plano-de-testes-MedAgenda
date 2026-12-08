const { api, get, post, put, patch, login } = require('./helpers/api');
const { fichaNova, contaNova } = require('./helpers/dados');

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const NEGADO = 'Você não tem permissão para esta ação';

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

async function entrar(email, senha) {
  return comToken((await login(email, senha)).body.token);
}

let crm = 50000 + Math.floor(Math.random() * 9000);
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
  return { id: r.body._id, api: await entrar(dados.email, dados.senha) };
}

async function pacienteComConta() {
  const ficha = await post('joana', '/api/pacientes', fichaNova());
  const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
  await post('admin', '/api/usuarios', dados);
  return { id: ficha.body._id, api: await entrar(dados.email, dados.senha) };
}

const PRONTUARIO = {
  queixa: 'dor de cabeca',
  anamnese: 'ha dois dias',
  diagnostico: 'cefaleia',
  conduta: 'repouso',
  prescricao: [{ medicamento: 'Dipirona 500 mg', posologia: '1 comprimido de 6 em 6 horas' }],
  atestadoDias: 1,
};

async function agendar(pacienteId, medicoId, ms) {
  const r = await post('joana', '/api/consultas', { pacienteId, medicoId, inicio: daqui(ms), tipo: 'PRIMEIRA', motivo: 'teste' });
  expect(r.status).toBe(201);
  return r.body._id;
}

async function realizada(med, pacienteId) {
  const id = await agendar(pacienteId, med.id, 10 * MIN);
  await patch('joana', `/api/consultas/${id}/confirmar`);
  await med.api.patch(`/api/consultas/${id}/iniciar`);
  await med.api.put(`/api/consultas/${id}/prontuario`, PRONTUARIO);
  expect((await med.api.patch(`/api/consultas/${id}/finalizar`)).status).toBe(200);
  return id;
}

async function statusDe(id) {
  return (await get('joana', `/api/consultas/${id}`)).body.status;
}

// cada teste monta o seu: medico e paciente donos da consulta,
// mais um medico e um paciente de fora
async function cenario() {
  const med = await medicoNovo();
  const outroMed = await medicoNovo();
  const pac = await pacienteComConta();
  const outroPac = await pacienteComConta();
  const quem = {
    admin: await entrar('admin@medagenda.dev', 'Admin@2026'),
    joana: await entrar('joana.lima@medagenda.dev', 'Secretaria@2026'),
    medico: med.api,
    'outro medico': outroMed.api,
    paciente: pac.api,
    'outro paciente': outroPac.api,
  };
  return { med, outroMed, pac, outroPac, quem };
}

describe('Matriz 3.1 - acoes sobre a consulta por perfil', () => {
  // CT-040 (tabela de decisao 1)
  test.each(['medico', 'outro medico'])('%s nao agenda consulta', async (perfil) => {
    const { med, pac, quem } = await cenario();
    const r = await quem[perfil].post('/api/consultas', { pacienteId: pac.id, medicoId: med.id, inicio: daqui(3 * DIA), tipo: 'PRIMEIRA', motivo: 'teste' });
    expect(r.status).toBe(403);
    expect(r.body.erro).toBe(NEGADO);
  });

  test.each(['medico', 'outro medico', 'paciente', 'outro paciente'])('%s nao confirma nem registra falta', async (perfil) => {
    const { med, pac, quem } = await cenario();
    const id = await agendar(pac.id, med.id, 2 * DIA);
    for (const acao of ['confirmar', 'falta']) {
      const r = await quem[perfil].patch(`/api/consultas/${id}/${acao}`);
      expect(r.status).toBe(403);
    }
    expect(await statusDe(id)).toBe('AGENDADA');
  });

  test('admin confirma consulta', async () => {
    const { med, pac, quem } = await cenario();
    const id = await agendar(pac.id, med.id, 2 * DIA);
    const r = await quem.admin.patch(`/api/consultas/${id}/confirmar`);
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('CONFIRMADA');
  });

  test.each(['medico', 'outro medico', 'outro paciente'])('%s nao cancela', async (perfil) => {
    const { med, pac, quem } = await cenario();
    const id = await agendar(pac.id, med.id, 3 * DIA);
    const r = await quem[perfil].patch(`/api/consultas/${id}/cancelar`, { motivo: 'teste' });
    expect(r.status).toBe(403);
    expect(await statusDe(id)).toBe('AGENDADA');
  });

  test('admin cancela', async () => {
    const { med, pac, quem } = await cenario();
    const id = await agendar(pac.id, med.id, 3 * DIA);
    const r = await quem.admin.patch(`/api/consultas/${id}/cancelar`, { motivo: 'teste' });
    expect(r.status).toBe(200);
  });

  test.each(['admin', 'joana', 'outro medico', 'paciente'])('%s nao inicia atendimento', async (perfil) => {
    const { med, pac, quem } = await cenario();
    const id = await agendar(pac.id, med.id, 10 * MIN);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    const r = await quem[perfil].patch(`/api/consultas/${id}/iniciar`);
    expect(r.status).toBe(403);
    expect(await statusDe(id)).toBe('CONFIRMADA');
  });

  test.each(['admin', 'joana', 'outro medico', 'paciente'])('%s nao finaliza atendimento', async (perfil) => {
    const { med, pac, quem } = await cenario();
    const id = await agendar(pac.id, med.id, 10 * MIN);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    await med.api.patch(`/api/consultas/${id}/iniciar`);
    await med.api.put(`/api/consultas/${id}/prontuario`, PRONTUARIO);
    const r = await quem[perfil].patch(`/api/consultas/${id}/finalizar`);
    expect(r.status).toBe(403);
    expect(await statusDe(id)).toBe('EM_ATENDIMENTO');
  });

  test.each(['admin', 'paciente'])('%s nao registra prontuario', async (perfil) => {
    const { med, pac, quem } = await cenario();
    const id = await agendar(pac.id, med.id, 10 * MIN);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    await med.api.patch(`/api/consultas/${id}/iniciar`);
    const r = await quem[perfil].put(`/api/consultas/${id}/prontuario`, PRONTUARIO);
    expect(r.status).toBe(403);
  });

  test('sem login tudo da 401', async () => {
    const { med, pac } = await cenario();
    const id = await agendar(pac.id, med.id, 3 * DIA);
    expect((await api().post('/api/consultas').send({})).status).toBe(401);
    expect((await api().get(`/api/consultas/${id}`)).status).toBe(401);
    for (const acao of ['confirmar', 'falta', 'cancelar', 'iniciar', 'finalizar']) {
      expect((await api().patch(`/api/consultas/${id}/${acao}`)).status).toBe(401);
    }
    expect((await api().get(`/api/consultas/${id}/comprovante.pdf`)).status).toBe(401);
  });
});

describe('Matriz 3.1 - quem ve o prontuario', () => {
  // CT-041
  const CAMPOS = ['queixa', 'anamnese', 'diagnostico', 'conduta', 'prescricao'];
  let id;
  let quem;
  beforeAll(async () => {
    const c = await cenario();
    quem = c.quem;
    id = await realizada(c.med, c.pac.id);
  });

  test('secretaria nao ve o prontuario no detalhe (DEF-023)', async () => {
    const r = await quem.joana.get(`/api/consultas/${id}`);
    expect(r.status).toBe(200);
    const texto = JSON.stringify(r.body);
    expect(texto).not.toContain('cefaleia');
    for (const campo of CAMPOS) expect(texto).not.toContain(`"${campo}"`);
  });

  test('secretaria nao ve o prontuario na lista', async () => {
    const r = await quem.joana.get('/api/consultas');
    expect(r.status).toBe(200);
    const c = r.body.find((x) => x._id === id);
    expect(c).toBeDefined();
    expect(JSON.stringify(c)).not.toContain('cefaleia');
  });

  test.each(['admin', 'medico', 'paciente'])('%s ve o prontuario', async (perfil) => {
    const r = await quem[perfil].get(`/api/consultas/${id}`);
    expect(r.status).toBe(200);
    expect(r.body.prontuario.diagnostico).toBe('cefaleia');
  });
});

describe('Matriz 3.1 - cada um so ve o que e seu', () => {
  // CT-042
  let id;
  let med, outroMed, pac, outroPac, quem;
  beforeAll(async () => {
    ({ med, outroMed, pac, outroPac, quem } = await cenario());
    id = await realizada(med, pac.id);
  });

  test.each(['outro medico', 'outro paciente'])('%s nao abre a consulta', async (perfil) => {
    const r = await quem[perfil].get(`/api/consultas/${id}`);
    expect(r.status).toBe(403);
  });

  test.each(['comprovante', 'receita', 'atestado'])('%s.pdf negado para joana, outro medico e outro paciente', async (doc) => {
    for (const perfil of ['joana', 'outro medico', 'outro paciente']) {
      const r = await quem[perfil].get(`/api/consultas/${id}/${doc}.pdf`);
      expect(r.status).toBe(403);
    }
  });

  test.each(['comprovante', 'receita', 'atestado'])('%s.pdf liberado para admin, medico e paciente', async (doc) => {
    for (const perfil of ['admin', 'medico', 'paciente']) {
      const r = await quem[perfil].get(`/api/consultas/${id}/${doc}.pdf`);
      expect(r.status).toBe(200);
    }
  });

  test('lista do medico so traz consultas dele', async () => {
    await agendar(pac.id, outroMed.id, 3 * DIA);
    const r = await quem.medico.get('/api/consultas');
    expect(r.status).toBe(200);
    expect(r.body.length).toBeGreaterThan(0);
    for (const c of r.body) expect(c.medico._id || c.medico).toBe(med.id);
  });

  test('lista do paciente so traz consultas dele', async () => {
    await agendar(outroPac.id, med.id, 4 * DIA);
    const r = await quem.paciente.get('/api/consultas');
    expect(r.status).toBe(200);
    expect(r.body.length).toBeGreaterThan(0);
    for (const c of r.body) expect(c.paciente._id || c.paciente).toBe(pac.id);
  });
});

describe('RF15 - relatorios por perfil', () => {
  // CT-043
  function mesPassado() {
    const d = new Date(Date.now() - 3 * HORA);
    const ini = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1));
    const fim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 0));
    return `inicio=${ini.toISOString().slice(0, 10)}&fim=${fim.toISOString().slice(0, 10)}`;
  }

  test('admin e secretaria veem consultas de todos os medicos', async () => {
    for (const nome of ['admin', 'joana']) {
      const r = await get(nome, '/api/relatorios/consultas?' + mesPassado());
      expect(r.status).toBe(200);
      expect(r.body.porMedico.length).toBeGreaterThan(1);
    }
  });

  test('helena ve so as consultas dela', async () => {
    const r = await get('helena', '/api/relatorios/consultas?' + mesPassado());
    expect(r.status).toBe(200);
    expect(r.body.porMedico.map((m) => m.medico)).toEqual(['Dra. Helena Costa']);
  });

  test('paciente nao ve relatorio de consultas', async () => {
    for (const rota of ['consultas', 'consultas.pdf']) {
      const r = await get('ana', `/api/relatorios/${rota}?` + mesPassado());
      expect(r.status).toBe(403);
    }
  });

  test('financeiro so para o admin', async () => {
    for (const rota of ['financeiro', 'financeiro.pdf']) {
      expect((await get('admin', `/api/relatorios/${rota}?` + mesPassado())).status).toBe(200);
      for (const nome of ['joana', 'helena', 'ana']) {
        expect((await get(nome, `/api/relatorios/${rota}?` + mesPassado())).status).toBe(403);
      }
    }
  });
});

describe('RF03 - fichas, contas e dados do medico por perfil', () => {
  // CT-044
  test('secretaria ve todas as fichas', async () => {
    const { pac, outroPac } = await cenario();
    const r = await get('joana', '/api/pacientes');
    expect(r.status).toBe(200);
    const ids = r.body.map((p) => p._id);
    expect(ids).toContain(pac.id);
    expect(ids).toContain(outroPac.id);
  });

  test('medico so ve fichas dos pacientes dele', async () => {
    const { outroMed, quem } = await cenario();
    const meuPac = await post('joana', '/api/pacientes', fichaNova());
    await agendar(meuPac.body._id, outroMed.id, 5 * DIA);
    const r = await quem['outro medico'].get('/api/pacientes');
    expect(r.status).toBe(200);
    const ids = r.body.map((p) => p._id);
    expect(ids).toContain(meuPac.body._id);
    const semConsulta = await post('joana', '/api/pacientes', fichaNova());
    expect(ids).not.toContain(semConsulta.body._id);
  });

  test('paciente nao lista fichas, usa /pacientes/eu', async () => {
    const { pac, quem } = await cenario();
    expect((await quem.paciente.get('/api/pacientes')).status).toBe(403);
    const eu = await quem.paciente.get('/api/pacientes/eu');
    expect(eu.status).toBe(200);
    expect(eu.body._id).toBe(pac.id);
  });

  test('medico nao cria ficha', async () => {
    const { quem } = await cenario();
    const r = await quem.medico.post('/api/pacientes', fichaNova());
    expect(r.status).toBe(403);
  });

  test('secretaria nao lista contas', async () => {
    expect((await get('joana', '/api/usuarios')).status).toBe(403);
  });

  // pode recusar (400/403) ou ignorar o campo, so nao pode gravar
  async function mudarPeloPerfil(campos) {
    const { med, quem } = await cenario();
    const r = await quem.medico.put('/api/perfil', campos);
    const eu = (await get('admin', '/api/usuarios')).body.find((u) => u._id === med.id);
    return { r, eu };
  }

  test('medico nao muda a propria duracao e crm pelo perfil', async () => {
    const { r, eu } = await mudarPeloPerfil({ duracaoConsulta: 60, crm: 'CRM/PB 99999' });
    expect([200, 400, 403]).toContain(r.status);
    expect(eu.duracaoConsulta).toBe(15);
    expect(eu.crm).not.toBe('CRM/PB 99999');
  });

  test('medico nao muda o proprio valor da consulta pelo perfil (DEF-024)', async () => {
    const { r, eu } = await mudarPeloPerfil({ valorConsulta: 1 });
    expect([200, 400, 403]).toContain(r.status);
    expect(eu.valorConsulta).toBe(200);
  });

  test('medico nao edita a propria conta pela rota de usuarios', async () => {
    const { med, quem } = await cenario();
    const r = await quem.medico.put(`/api/usuarios/${med.id}`, { valorConsulta: 1 });
    expect(r.status).toBe(403);
  });

  test('admin muda o valor da consulta do medico', async () => {
    const m = await medicoNovo();
    const r = await put('admin', `/api/usuarios/${m.id}`, { valorConsulta: 210 });
    expect(r.status).toBe(200);
    expect(r.body.valorConsulta).toBe(210);
  });
});
