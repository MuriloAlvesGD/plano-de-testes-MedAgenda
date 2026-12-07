const { get, post, patch } = require('./helpers/api');
const { fichaNova, contaNova } = require('./helpers/dados');
const { proximoDia, horario, diaUtilAnterior, SEG, TER, QUA } = require('./helpers/datas');

// medico novo com a mesma agenda da Dra. Helena (seg a sex, 08-12 e 14-18, 30 min)
// assim as consultas do seed nao ocupam os horarios dos testes
let crm = 50000 + Math.floor(Math.random() * 20000);
async function medicoNovo() {
  crm++;
  const agenda = [];
  for (let dia = 1; dia <= 5; dia++) {
    agenda.push({ diaSemana: dia, inicio: '08:00', fim: '12:00' });
    agenda.push({ diaSemana: dia, inicio: '14:00', fim: '18:00' });
  }
  const r = await post('admin', '/api/usuarios', contaNova('MEDICO', {
    crm: 'CRM/PB ' + crm,
    especialidade: 'Clinica Geral',
    valorConsulta: 200,
    duracaoConsulta: 30,
    agenda,
  }));
  expect(r.status).toBe(201);
  return r.body._id;
}

async function pacienteNovo() {
  const r = await post('joana', '/api/pacientes', fichaNova());
  expect(r.status).toBe(201);
  return r.body._id;
}

function agendar(pacienteId, medicoId, inicio) {
  return post('joana', '/api/consultas', { pacienteId, medicoId, inicio, tipo: 'PRIMEIRA', motivo: 'teste' });
}

async function horariosLivres(medicoId, data) {
  const r = await get('joana', `/api/medicos/${medicoId}/horarios?data=${data}`);
  expect(r.status).toBe(200);
  return r.body.horarios.map((h) => new Date(h).getTime());
}

const ms = (iso) => new Date(iso).getTime();

async function medicoDoSeed(nome) {
  const r = await get('joana', '/api/medicos');
  return r.body.find((m) => m.nome.includes(nome))._id;
}

describe('RF04 / RF05 - horarios livres e encaixe', () => {
  // CT-019
  test('lista de medicos traz os medicos do seed', async () => {
    const r = await get('joana', '/api/medicos');
    expect(r.status).toBe(200);
    const nomes = r.body.map((m) => m.nome);
    expect(nomes).toEqual(expect.arrayContaining(['Dra. Helena Costa', 'Dr. Ricardo Alves']));
  });

  test('medico desativado sai da lista', async () => {
    const med = await medicoNovo();
    const d = await patch('admin', `/api/usuarios/${med}/ativo`, { ativo: false });
    expect(d.status).toBe(200);
    const r = await get('joana', '/api/medicos');
    expect(r.body.map((m) => m._id)).not.toContain(med);
  });

  test('horarios de 30 em 30 min dentro dos blocos da agenda', async () => {
    const med = await medicoNovo();
    const data = proximoDia(SEG);
    const livres = await horariosLivres(med, data);
    expect(livres.length).toBe(16);
    expect(livres).toContain(ms(horario(data, '08:00')));
    expect(livres).toContain(ms(horario(data, '11:30')));
    expect(livres).toContain(ms(horario(data, '14:00')));
    expect(livres).toContain(ms(horario(data, '17:30')));
    expect(livres).not.toContain(ms(horario(data, '12:00')));
  });

  test('dr. ricardo nao tem horario na segunda', async () => {
    const ricardo = await medicoDoSeed('Ricardo');
    const livres = await horariosLivres(ricardo, proximoDia(SEG));
    expect(livres).toEqual([]);
  });

  test('recepcao faz encaixe com horario digitado', async () => {
    const med = await medicoNovo();
    const r = await agendar(await pacienteNovo(), med, horario(proximoDia(SEG), '10:00'));
    expect(r.status).toBe(201);
    expect(r.body.status).toBeDefined();
  });
});

describe('RN07 - horario precisa estar na agenda', () => {
  // CT-020
  test('dia em que o medico nao atende e recusado', async () => {
    const ricardo = await medicoDoSeed('Ricardo');
    const r = await agendar(await pacienteNovo(), ricardo, horario(proximoDia(SEG), '09:00'));
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('Horário fora da agenda do médico');
  });

  // CT-021
  test('data e hora no passado sao recusadas (DEF-002)', async () => {
    const med = await medicoNovo();
    const r = await agendar(await pacienteNovo(), med, horario(diaUtilAnterior(), '09:00'));
    expect(r.status).toBe(422);
  });

  // CT-022 (valor limite no fim do bloco)
  test('consulta que termina junto com o bloco e aceita', async () => {
    const med = await medicoNovo();
    const r = await agendar(await pacienteNovo(), med, horario(proximoDia(SEG), '11:30'));
    expect(r.status).toBe(201);
  });

  test('consulta que passa do fim do bloco e recusada (DEF-003)', async () => {
    const med = await medicoNovo();
    const r = await agendar(await pacienteNovo(), med, horario(proximoDia(SEG), '11:45'));
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('Horário fora da agenda do médico');
  });

  test('consulta antes do inicio do bloco e recusada', async () => {
    const med = await medicoNovo();
    const r = await agendar(await pacienteNovo(), med, horario(proximoDia(SEG), '07:30'));
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('Horário fora da agenda do médico');
  });
});

describe('RN07 - sobreposicao de consultas', () => {
  // CT-023
  test('mesmo horario de consulta ativa da 409', async () => {
    const med = await medicoNovo();
    const data = proximoDia(TER);
    const a = await agendar(await pacienteNovo(), med, horario(data, '09:00'));
    expect(a.status).toBe(201);
    const b = await agendar(await pacienteNovo(), med, horario(data, '09:00'));
    expect(b.status).toBe(409);
    expect(b.body.erro).toBe('Horário já ocupado');
  });

  test('sobreposicao parcial tambem da 409 (DEF-004)', async () => {
    const med = await medicoNovo();
    const data = proximoDia(TER);
    const a = await agendar(await pacienteNovo(), med, horario(data, '09:00'));
    expect(a.status).toBe(201);
    const b = await agendar(await pacienteNovo(), med, horario(data, '09:15'));
    expect(b.status).toBe(409);
  });

  test('horario de consulta cancelada pode ser usado de novo', async () => {
    const med = await medicoNovo();
    const data = proximoDia(TER);
    const a = await agendar(await pacienteNovo(), med, horario(data, '09:00'));
    const c = await patch('joana', `/api/consultas/${a.body._id}/cancelar`, { motivo: 'teste' });
    expect(c.status).toBe(200);
    const b = await agendar(await pacienteNovo(), med, horario(data, '09:00'));
    expect(b.status).toBe(201);
  });
});

describe('RN07 / RN11 - horario cancelado volta a ficar livre', () => {
  // CT-024
  test('14:00 some depois de agendar e volta depois de cancelar', async () => {
    const med = await medicoNovo();
    const data = proximoDia(QUA);
    const as14 = ms(horario(data, '14:00'));
    expect(await horariosLivres(med, data)).toContain(as14);

    const a = await agendar(await pacienteNovo(), med, horario(data, '14:00'));
    expect(a.status).toBe(201);
    expect(await horariosLivres(med, data)).not.toContain(as14);

    await patch('joana', `/api/consultas/${a.body._id}/cancelar`, { motivo: 'teste' });
    expect(await horariosLivres(med, data)).toContain(as14);
  });
});
