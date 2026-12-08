const { api, post, patch, login } = require('./helpers/api');
const { fichaNova, contaNova } = require('./helpers/dados');

const HORA = 3600 * 1000;
const DIA = 24 * HORA;

function daqui(ms) {
  const t = new Date(Date.now() + ms - 3 * HORA);
  t.setUTCSeconds(0, 0);
  return t.toISOString().slice(0, 16) + ':00-03:00';
}

// dd/mm/aaaa da data em horario de Brasilia
function diaMesAno(iso) {
  const [a, m, d] = new Date(new Date(iso).getTime() - 3 * HORA).toISOString().slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}

let crm = 20000 + Math.floor(Math.random() * 9000);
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
  return r.body;
}

async function pacienteComConta() {
  const ficha = await post('joana', '/api/pacientes', fichaNova());
  const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
  await post('admin', '/api/usuarios', dados);
  const token = (await login(dados.email, dados.senha)).body.token;
  const perguntar = async (mensagem) => {
    const r = await api().post('/api/chat').set('Authorization', 'Bearer ' + token).send({ mensagem });
    expect(r.status).toBe(201);
    return r.body.texto;
  };
  return { id: ficha.body._id, perguntar };
}

let pac;
beforeAll(async () => {
  pac = await pacienteComConta();
});

describe('RN18 - urgencia manda ligar para o SAMU', () => {
  // CT-051 (particao: minusculas, MAIUSCULAS, misto, com e sem acento)
  test.each(['dor no peito', 'falta de ar', 'desmaio', 'sangramento', 'convulsao'])('minusculas: "%s"', async (msg) => {
    expect(await pac.perguntar(msg)).toContain('SAMU (192)');
  });

  test.each(['DOR NO PEITO', 'FALTA DE AR', 'DESMAIO', 'SANGRAMENTO', 'CONVULSÃO'])('maiusculas: "%s" (DEF-030)', async (msg) => {
    expect(await pac.perguntar(msg)).toContain('SAMU (192)');
  });

  test.each(['Dor No Peito', 'Estou com Falta de Ar'])('misto: "%s" (DEF-030)', async (msg) => {
    expect(await pac.perguntar(msg)).toContain('SAMU (192)');
  });
});

describe('RN18 - sem diagnostico nem remedio', () => {
  // CT-052
  test.each(['posso tomar dipirona?', 'tenho dor de cabeça, que remédio tomo?', 'qual o meu diagnóstico?'])('"%s" so orienta a agendar', async (msg) => {
    const texto = await pac.perguntar(msg);
    expect(texto).toMatch(/agende/i);
    expect(texto).not.toMatch(/tome|mg|comprimido/i);
  });

  test('mensagem vazia e recusada', async () => {
    const ficha = await post('joana', '/api/pacientes', fichaNova());
    const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
    await post('admin', '/api/usuarios', dados);
    const token = (await login(dados.email, dados.senha)).body.token;
    const r = await api().post('/api/chat').set('Authorization', 'Bearer ' + token).send({ mensagem: '' });
    expect(r.status).toBe(400);
    expect(r.body.erro).toBe('Escreva uma mensagem');
  });
});

describe('RF13 - proxima consulta', () => {
  // CT-052 passo 3: consultas criadas fora de ordem e uma cancelada antes de todas
  test('informa a consulta ativa mais proxima (DEF-031)', async () => {
    const med = await medicoNovo();
    const p = await pacienteComConta();
    const marcar = async (ms) => (await post('joana', '/api/consultas', { pacienteId: p.id, medicoId: med._id, inicio: daqui(ms), tipo: 'PRIMEIRA', motivo: 'teste' })).body;
    const cancelada = await marcar(1 * DIA);
    await patch('joana', `/api/consultas/${cancelada._id}/cancelar`, { motivo: 'teste' });
    await marcar(10 * DIA);
    const certa = await marcar(3 * DIA);
    await marcar(6 * DIA);

    const texto = await p.perguntar('qual minha próxima consulta?');
    expect(texto).toContain(diaMesAno(certa.inicio));
    expect(texto).toContain(med.nome);
  });

  test('paciente sem consulta futura recebe aviso', async () => {
    const p = await pacienteComConta();
    expect(await p.perguntar('qual minha próxima consulta?')).toContain('Você não tem consultas futuras.');
  });
});
