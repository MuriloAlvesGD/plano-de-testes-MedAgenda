const { api, get, post, patch, login } = require('./helpers/api');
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
    patch: (rota, corpo) => auth(api().patch(rota)).send(corpo || {}),
    put: (rota, corpo) => auth(api().put(rota)).send(corpo),
  };
}

// medico que atende todo dia, o dia inteiro (consulta de 15 min)
let crm = 30000 + Math.floor(Math.random() * 9000);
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
  const l = await login(dados.email, dados.senha);
  return { id: r.body._id, api: comToken(l.body.token) };
}

async function consultaNova(med, ms, pacienteId) {
  if (!pacienteId) pacienteId = (await post('joana', '/api/pacientes', fichaNova())).body._id;
  const r = await post('joana', '/api/consultas', {
    pacienteId,
    medicoId: med.id,
    inicio: daqui(ms),
    tipo: 'PRIMEIRA',
    motivo: 'teste',
  });
  expect(r.status).toBe(201);
  return r.body._id;
}

const PRONTUARIO = {
  queixa: 'dor de cabeca',
  anamnese: 'ha dois dias',
  diagnostico: 'cefaleia',
  conduta: 'repouso e hidratacao',
  prescricao: [{ medicamento: 'Dipirona 500 mg', posologia: '1 comprimido de 6 em 6 horas' }],
  diasAtestado: 2,
};

async function statusDe(id) {
  const r = await get('joana', `/api/consultas/${id}`);
  return r.body.status;
}

describe('RN11 - fluxo completo da consulta', () => {
  // CT-030 (transicao de estados)
  test('agendada -> confirmada -> em atendimento -> realizada', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 10 * MIN);
    expect(await statusDe(id)).toBe('AGENDADA');

    const c = await patch('joana', `/api/consultas/${id}/confirmar`);
    expect(c.body.status).toBe('CONFIRMADA');

    const i = await med.api.patch(`/api/consultas/${id}/iniciar`);
    expect(i.body.status).toBe('EM_ATENDIMENTO');

    const p = await med.api.put(`/api/consultas/${id}/prontuario`, PRONTUARIO);
    expect(p.status).toBe(200);

    const f = await med.api.patch(`/api/consultas/${id}/finalizar`);
    expect(f.status).toBe(200);
    expect(f.body.status).toBe('REALIZADA');
  });
});

describe('RN11 - transicoes invalidas', () => {
  // CT-031
  test('medico nao inicia consulta que nao foi confirmada', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 10 * MIN);
    const r = await med.api.patch(`/api/consultas/${id}/iniciar`);
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('Só consultas confirmadas podem ser iniciadas');
    expect(await statusDe(id)).toBe('AGENDADA');
  });

  test('medico nao inicia em dia diferente do dia da consulta (DEF-015)', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 2 * DIA);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    const r = await med.api.patch(`/api/consultas/${id}/iniciar`);
    expect(r.status).toBe(422);
    expect(await statusDe(id)).toBe('CONFIRMADA');
  });

  test('falta antes do horario e recusada', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 3 * DIA);
    const r = await patch('joana', `/api/consultas/${id}/falta`);
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('Só é possível registrar falta depois do horário da consulta');
    expect(await statusDe(id)).toBe('AGENDADA');
  });

  // CT-032
  test('finalizar sem prontuario e recusado', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 10 * MIN);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    await med.api.patch(`/api/consultas/${id}/iniciar`);
    const r = await med.api.patch(`/api/consultas/${id}/finalizar`);
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('Registre o prontuário com diagnóstico antes de finalizar');
    expect(await statusDe(id)).toBe('EM_ATENDIMENTO');
  });

  test('finalizar com prontuario sem diagnostico e recusado', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 10 * MIN);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    await med.api.patch(`/api/consultas/${id}/iniciar`);
    await med.api.put(`/api/consultas/${id}/prontuario`, { ...PRONTUARIO, diagnostico: '' });
    const r = await med.api.patch(`/api/consultas/${id}/finalizar`);
    expect(r.status).toBe(422);
    expect(await statusDe(id)).toBe('EM_ATENDIMENTO');
  });
});

describe('RN11 - estados finais nao mudam', () => {
  // CT-033
  async function realizada() {
    const med = await medicoNovo();
    const id = await consultaNova(med, 10 * MIN);
    await patch('joana', `/api/consultas/${id}/confirmar`);
    await med.api.patch(`/api/consultas/${id}/iniciar`);
    await med.api.put(`/api/consultas/${id}/prontuario`, PRONTUARIO);
    await med.api.patch(`/api/consultas/${id}/finalizar`);
    return { id, med };
  }

  test.each(['confirmar', 'falta'])('realizada nao aceita %s', async (acao) => {
    const { id } = await realizada();
    const r = await patch('joana', `/api/consultas/${id}/${acao}`);
    expect(r.status).toBe(422);
    expect(await statusDe(id)).toBe('REALIZADA');
  });

  test('realizada nao pode ser iniciada de novo', async () => {
    const { id, med } = await realizada();
    const r = await med.api.patch(`/api/consultas/${id}/iniciar`);
    expect(r.status).toBe(422);
  });

  test('realizada nao pode ser cancelada (DEF-016)', async () => {
    const { id } = await realizada();
    const r = await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'teste' });
    expect(r.status).toBe(422);
    expect(await statusDe(id)).toBe('REALIZADA');
  });

  test('cancelada nao pode ser confirmada', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 4 * DIA);
    await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'teste' });
    const r = await patch('joana', `/api/consultas/${id}/confirmar`);
    expect(r.status).toBe(422);
  });

  test('cancelada nao pode ser cancelada de novo (DEF-016)', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 4 * DIA);
    await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'teste' });
    const r = await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'outra vez' });
    expect(r.status).toBe(422);
  });

  // falta so pode ser registrada depois do horario, entao usa uma do seed
  test('consulta com falta nao pode ser cancelada (DEF-016)', async () => {
    const todas = await get('joana', '/api/consultas');
    const faltou = todas.body.find((c) => c.status === 'FALTOU');
    const r = await patch('joana', `/api/consultas/${faltou._id}/cancelar`, { motivo: 'teste' });
    expect(r.status).toBe(422);
    expect(await statusDe(faltou._id)).toBe('FALTOU');
  });
});

describe('RN12 - paciente cancela ate 24h antes', () => {
  // CT-034 (valor limite)
  async function pacienteComConta() {
    const ficha = await post('joana', '/api/pacientes', fichaNova());
    const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
    await post('admin', '/api/usuarios', dados);
    const l = await login(dados.email, dados.senha);
    return { id: ficha.body._id, api: comToken(l.body.token) };
  }

  test('com 24h01 de antecedencia o paciente cancela', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const id = await consultaNova(med, 24 * HORA + 2 * MIN, pac.id);
    const r = await pac.api.patch(`/api/consultas/${id}/cancelar`, { motivo: 'nao vou poder ir' });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('CANCELADA');
  });

  test('com 23h59 o paciente nao cancela mais (DEF-017)', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const id = await consultaNova(med, 24 * HORA - MIN, pac.id);
    const r = await pac.api.patch(`/api/consultas/${id}/cancelar`, { motivo: 'nao vou poder ir' });
    expect(r.status).toBe(422);
    expect(await statusDe(id)).toBe('AGENDADA');
  });

  test('com 23h59 a recepcao ainda cancela', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const id = await consultaNova(med, 24 * HORA - MIN, pac.id);
    const r = await patch('joana', `/api/consultas/${id}/cancelar`, { motivo: 'paciente ligou' });
    expect(r.status).toBe(200);
  });
});

describe('RF07 - cancelamento exige motivo', () => {
  // CT-035
  test('recepcao cancela sem motivo e recusado (DEF-018)', async () => {
    const med = await medicoNovo();
    const id = await consultaNova(med, 4 * DIA);
    const r = await patch('joana', `/api/consultas/${id}/cancelar`, {});
    expect(r.status).toBe(400);
    expect(await statusDe(id)).toBe('AGENDADA');
  });

  test('paciente cancela sem motivo e recusado (DEF-018)', async () => {
    const med = await medicoNovo();
    const ficha = await post('joana', '/api/pacientes', fichaNova());
    const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
    await post('admin', '/api/usuarios', dados);
    const pac = comToken((await login(dados.email, dados.senha)).body.token);
    const id = await consultaNova(med, 4 * DIA, ficha.body._id);
    const r = await pac.patch(`/api/consultas/${id}/cancelar`, {});
    expect(r.status).toBe(400);
  });
});
