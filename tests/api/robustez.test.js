const { api, get, post, token, login } = require('./helpers/api');
const { fichaNova, contaNova } = require('./helpers/dados');

const HORA = 3600 * 1000;
const DIA = 24 * HORA;

function daqui(ms) {
  const t = new Date(Date.now() + ms - 3 * HORA);
  t.setUTCSeconds(0, 0);
  return t.toISOString().slice(0, 16) + ':00-03:00';
}

let crm = 15000 + Math.floor(Math.random() * 4000);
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
  return r.body._id;
}

// consultas do medico que nao foram canceladas
async function consultasDo(medicoId) {
  const r = await get('admin', '/api/consultas');
  return r.body.filter((c) => (c.medico._id || c.medico) === medicoId && c.status !== 'CANCELADA');
}

describe('RNF06 - envio repetido nao duplica consulta', () => {
  // CT-053
  test('recepcao manda 5 POST iguais ao mesmo tempo (DEF-033)', async () => {
    const medicoId = await medicoNovo();
    const pac = await post('joana', '/api/pacientes', fichaNova());
    const corpo = { pacienteId: pac.body._id, medicoId, inicio: daqui(3 * DIA), tipo: 'PRIMEIRA', motivo: 'teste' };
    const t = await token('joana');
    const rs = await Promise.all(
      Array.from({ length: 5 }, () => api().post('/api/consultas').set('Authorization', 'Bearer ' + t).send(corpo)),
    );
    const status = rs.map((r) => r.status).sort();
    expect(status).toEqual([201, 409, 409, 409, 409]);
    expect(await consultasDo(medicoId)).toHaveLength(1);
  });

  test('paciente da duplo clique no portal (DEF-033)', async () => {
    const medicoId = await medicoNovo();
    const ficha = await post('joana', '/api/pacientes', fichaNova());
    const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
    await post('admin', '/api/usuarios', dados);
    const t = (await login(dados.email, dados.senha)).body.token;
    const corpo = { medicoId, inicio: daqui(3 * DIA), tipo: 'PRIMEIRA', motivo: 'teste' };
    const rs = await Promise.all([1, 2].map(() => api().post('/api/consultas').set('Authorization', 'Bearer ' + t).send(corpo)));
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await consultasDo(medicoId)).toHaveLength(1);
  });

  test('mesmo POST repetido depois (F5) da 409', async () => {
    const medicoId = await medicoNovo();
    const pac = await post('joana', '/api/pacientes', fichaNova());
    const corpo = { pacienteId: pac.body._id, medicoId, inicio: daqui(3 * DIA), tipo: 'PRIMEIRA', motivo: 'teste' };
    expect((await post('joana', '/api/consultas', corpo)).status).toBe(201);
    const r = await post('joana', '/api/consultas', corpo);
    expect(r.status).toBe(409);
    expect(r.body.erro).toBe('Horário já ocupado');
  });
});

describe('RNF01 / RNF07 - padrao dos erros', () => {
  // CT-054
  // nada de stack trace, caminho de arquivo ou erro do banco na resposta
  function semDetalheInterno(r) {
    const texto = JSON.stringify(r.body) + (r.text || '');
    expect(texto).not.toMatch(/at \w+ \(|node_modules|\.js:\d+|Cast to ObjectId|Mongo|E11000|SyntaxError/i);
  }

  test('id malformado da 404', async () => {
    const r = await get('joana', '/api/consultas/123');
    expect(r.status).toBe(404);
    expect(typeof r.body.erro).toBe('string');
    semDetalheInterno(r);
  });

  test('id valido que nao existe da 404', async () => {
    const r = await get('joana', '/api/consultas/000000000000000000000000');
    expect(r.status).toBe(404);
    semDetalheInterno(r);
  });

  test('json quebrado da 400', async () => {
    const r = await api()
      .post('/api/consultas')
      .set('Authorization', 'Bearer ' + (await token('joana')))
      .set('Content-Type', 'application/json')
      .send('{"pacienteId": ');
    expect(r.status).toBe(400);
    semDetalheInterno(r);
  });

  test('login com objeto no lugar do email da 401', async () => {
    const r = await api().post('/api/auth/login').send({ email: { $ne: null }, senha: { $ne: null } });
    expect([400, 401]).toContain(r.status);
    expect(r.body.token).toBeUndefined();
    semDetalheInterno(r);
  });

  test('rota que nao existe da 404', async () => {
    const r = await get('joana', '/api/naoexiste');
    expect(r.status).toBe(404);
    semDetalheInterno(r);
  });
});
