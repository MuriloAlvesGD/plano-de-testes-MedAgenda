const { api, post, patch, login } = require('./helpers/api');
const { fichaNova, contaNova } = require('./helpers/dados');
const { textoDoPdf } = require('./helpers/pdf');

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

function daqui(ms) {
  const t = new Date(Date.now() + ms - 3 * HORA);
  t.setUTCSeconds(0, 0);
  return t.toISOString().slice(0, 16) + ':00-03:00';
}

// junta o corpo binario do pdf num Buffer
function binario(res, cb) {
  const partes = [];
  res.on('data', (p) => partes.push(p));
  res.on('end', () => cb(null, Buffer.concat(partes)));
}

function comToken(token) {
  const auth = (req) => req.set('Authorization', 'Bearer ' + token);
  return {
    patch: (rota, corpo) => auth(api().patch(rota)).send(corpo || {}),
    put: (rota, corpo) => auth(api().put(rota)).send(corpo),
    pdf: (rota) => auth(api().get(rota)).buffer(true).parse(binario),
  };
}

let crm = 10000 + Math.floor(Math.random() * 9000);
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
  return { id: r.body._id, nome: r.body.nome, crm: r.body.crm, api: comToken(l.body.token) };
}

async function pacienteComConta() {
  const ficha = await post('joana', '/api/pacientes', fichaNova());
  const dados = contaNova('PACIENTE', { pacienteId: ficha.body._id });
  await post('admin', '/api/usuarios', dados);
  const l = await login(dados.email, dados.senha);
  return { ficha: ficha.body, api: comToken(l.body.token) };
}

const PRONTUARIO = {
  queixa: 'dor de cabeca',
  anamnese: 'ha dois dias',
  diagnostico: 'cefaleia',
  conduta: 'repouso e hidratacao',
  prescricao: [{ medicamento: 'Dipirona 500 mg', posologia: '1 comprimido de 6 em 6 horas' }],
  atestadoDias: 2,
};

async function agendar(pacienteId, med, ms) {
  const r = await post('joana', '/api/consultas', { pacienteId, medicoId: med.id, inicio: daqui(ms), tipo: 'PRIMEIRA', motivo: 'teste' });
  expect(r.status).toBe(201);
  return r.body._id;
}

// consulta de hoje ja em atendimento
async function emAtendimento(med, pacienteId) {
  if (!pacienteId) pacienteId = (await post('joana', '/api/pacientes', fichaNova())).body._id;
  const id = await agendar(pacienteId, med, 10 * MIN);
  await patch('joana', `/api/consultas/${id}/confirmar`);
  const r = await med.api.patch(`/api/consultas/${id}/iniciar`);
  expect(r.status).toBe(200);
  return id;
}

async function realizada(med, pacienteId, prontuario = PRONTUARIO) {
  const id = await emAtendimento(med, pacienteId);
  expect((await med.api.put(`/api/consultas/${id}/prontuario`, prontuario)).status).toBe(200);
  expect((await med.api.patch(`/api/consultas/${id}/finalizar`)).status).toBe(200);
  return id;
}

describe('RN13 - dias de atestado', () => {
  // CT-036 (valor limite e particao)
  test.each([0, 15])('%i dias e aceito', async (atestadoDias) => {
    const med = await medicoNovo();
    const id = await emAtendimento(med);
    const r = await med.api.put(`/api/consultas/${id}/prontuario`, { ...PRONTUARIO, atestadoDias });
    expect(r.status).toBe(200);
    expect(r.body.prontuario.atestadoDias).toBe(atestadoDias);
  });

  test.each([16, 2.5])('%s dias e recusado', async (atestadoDias) => {
    const med = await medicoNovo();
    const id = await emAtendimento(med);
    const r = await med.api.put(`/api/consultas/${id}/prontuario`, { ...PRONTUARIO, atestadoDias });
    expect(r.status).toBe(400);
    expect(r.body.erro).toBe('atestadoDias: de 0 a 15');
  });

  test('-1 dia e recusado (DEF-019)', async () => {
    const med = await medicoNovo();
    const id = await emAtendimento(med);
    const r = await med.api.put(`/api/consultas/${id}/prontuario`, { ...PRONTUARIO, atestadoDias: -1 });
    expect(r.status).toBe(400);
  });
});

describe('RN13 - quem registra o prontuario', () => {
  // CT-037
  test('outro medico nao registra prontuario na consulta (DEF-020)', async () => {
    const med = await medicoNovo();
    const outro = await medicoNovo();
    const id = await emAtendimento(med);
    const r = await outro.api.put(`/api/consultas/${id}/prontuario`, PRONTUARIO);
    expect(r.status).toBe(403);
  });

  test('secretaria nao registra prontuario', async () => {
    const med = await medicoNovo();
    const id = await emAtendimento(med);
    const joana = comToken((await login('joana.lima@medagenda.dev', 'Secretaria@2026')).body.token);
    const r = await joana.put(`/api/consultas/${id}/prontuario`, PRONTUARIO);
    expect(r.status).toBe(403);
  });

  test('depois de finalizar o prontuario nao muda', async () => {
    const med = await medicoNovo();
    const id = await realizada(med);
    const r = await med.api.put(`/api/consultas/${id}/prontuario`, { ...PRONTUARIO, diagnostico: 'outro' });
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('O prontuário só pode ser registrado durante o atendimento');
  });
});

describe('RN14 - quando cada documento sai', () => {
  // CT-038
  test('consulta agendada: comprovante sai, receita e atestado nao', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const id = await agendar(pac.ficha._id, med, 3 * DIA);

    const comp = await pac.api.pdf(`/api/consultas/${id}/comprovante.pdf`);
    expect(comp.status).toBe(200);
    expect(comp.headers['content-type']).toMatch(/application\/pdf/);

    for (const doc of ['receita', 'atestado']) {
      const r = await pac.api.pdf(`/api/consultas/${id}/${doc}.pdf`);
      expect(r.status).toBe(422);
      expect(JSON.parse(r.body.toString()).erro).toBe('Documento disponível após a consulta');
    }
  });

  test('realizada sem prescricao e sem atestado nao gera os dois', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const id = await realizada(med, pac.ficha._id, { ...PRONTUARIO, prescricao: [], atestadoDias: 0 });

    const rec = await pac.api.pdf(`/api/consultas/${id}/receita.pdf`);
    expect(rec.status).not.toBe(200);
    expect(JSON.parse(rec.body.toString()).erro).toBe('Consulta sem prescrição');

    const at = await pac.api.pdf(`/api/consultas/${id}/atestado.pdf`);
    expect(at.status).not.toBe(200);
    expect(JSON.parse(at.body.toString()).erro).toBe('Consulta sem atestado');
  });

  test('realizada com prescricao e atestado gera os dois pdfs', async () => {
    const med = await medicoNovo();
    const pac = await pacienteComConta();
    const id = await realizada(med, pac.ficha._id);
    for (const doc of ['receita', 'atestado']) {
      const r = await pac.api.pdf(`/api/consultas/${id}/${doc}.pdf`);
      expect(r.status).toBe(200);
      expect(r.headers['content-type']).toMatch(/application\/pdf/);
    }
  });
});

describe('RN14 / RN19 - conteudo dos pdfs', () => {
  // CT-039
  let med;
  let pac;
  let receita;
  let atestado;

  beforeAll(async () => {
    med = await medicoNovo();
    pac = await pacienteComConta();
    const id = await realizada(med, pac.ficha._id);
    receita = textoDoPdf((await pac.api.pdf(`/api/consultas/${id}/receita.pdf`)).body);
    atestado = textoDoPdf((await pac.api.pdf(`/api/consultas/${id}/atestado.pdf`)).body);
  });

  test('receita traz clinica, paciente, remedio e medico', () => {
    expect(receita).toContain('Clínica MedAgenda');
    expect(receita).toContain(pac.ficha.nome);
    expect(receita).toContain(pac.ficha.cpf);
    expect(receita).toContain('Dipirona 500 mg');
    expect(receita).toContain('1 comprimido de 6 em 6 horas');
    expect(receita).toContain(med.nome);
    expect(receita).toContain(med.crm);
  });

  test('atestado traz clinica, paciente, dias e medico', () => {
    expect(atestado).toContain('Clínica MedAgenda');
    expect(atestado).toContain(pac.ficha.nome);
    expect(atestado).toContain('2 dia(s)');
    expect(atestado).toContain(med.nome);
    expect(atestado).toContain(med.crm);
  });

  test('data da consulta no formato dd/mm/aaaa hh:mm (DEF-021)', () => {
    const linha = receita.split('\n').find((l) => l.startsWith('Data da consulta'));
    expect(linha).toMatch(/^Data da consulta: \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
  });

  test('texto do atestado termina sem pontuacao sobrando (DEF-022)', () => {
    expect(atestado).not.toMatch(/,\./);
  });
});
