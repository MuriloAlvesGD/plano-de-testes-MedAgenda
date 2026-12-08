// monta os dados de cada fluxo direto pela api, para a tela testar so o fluxo
const API = process.env.API_URL || 'http://localhost:3000';

const SEED = {
  admin: ['admin@medagenda.dev', 'Admin@2026'],
  joana: ['joana.lima@medagenda.dev', 'Secretaria@2026'],
};

let contador = 0;
const sufixo = () => Date.now().toString(36) + ++contador;

async function chamar(metodo, rota, token, corpo) {
  const r = await fetch(API + rota, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${metodo} ${rota} deu ${r.status}: ${JSON.stringify(dados)}`);
  return dados;
}

const tokens = {};
async function tokenDe(nome) {
  if (!tokens[nome]) {
    const [email, senha] = SEED[nome];
    tokens[nome] = (await chamar('POST', '/api/auth/login', null, { email, senha })).token;
  }
  return tokens[nome];
}

function gerarCpf() {
  const n = [];
  for (let i = 0; i < 9; i++) n.push(Math.floor(Math.random() * 10));
  const dig = (b) => {
    let soma = 0;
    for (let i = 0; i < b.length; i++) soma += b[i] * (b.length + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  n.push(dig(n));
  n.push(dig(n));
  const s = n.join('');
  return `${s.slice(0, 3)}.${s.slice(3, 6)}.${s.slice(6, 9)}-${s.slice(9)}`;
}

// medico que atende todo dia o dia inteiro, consultas de 30 min
async function criarMedico() {
  const agenda = [];
  for (let dia = 0; dia <= 6; dia++) agenda.push({ diaSemana: dia, inicio: '00:00', fim: '23:59' });
  const m = await chamar('POST', '/api/usuarios', await tokenDe('admin'), {
    nome: 'Dr. E2E ' + sufixo(),
    email: `medico.e2e.${sufixo()}@medagenda.dev`,
    telefone: '(83) 99999-0000',
    senha: 'Teste1234',
    perfil: 'MEDICO',
    crm: 'CRM/PB ' + (30000 + Math.floor(Math.random() * 60000)),
    especialidade: 'Clinica Geral',
    valorConsulta: 200,
    duracaoConsulta: 30,
    agenda,
  });
  return { id: m._id, nome: m.nome, email: m.email, senha: 'Teste1234' };
}

async function criarFicha() {
  return chamar('POST', '/api/pacientes', await tokenDe('joana'), {
    nome: 'Paciente E2E ' + sufixo(),
    cpf: gerarCpf(),
    dataNascimento: '1990-05-10',
    telefone: '(83) 99999-1234',
  });
}

async function criarPacienteComConta() {
  const ficha = await criarFicha();
  const email = `paciente.e2e.${sufixo()}@medagenda.dev`;
  await chamar('POST', '/api/usuarios', await tokenDe('admin'), {
    nome: ficha.nome,
    email,
    telefone: '(83) 99999-1234',
    senha: 'Teste1234',
    perfil: 'PACIENTE',
    pacienteId: ficha._id,
  });
  return { ficha, email, senha: 'Teste1234' };
}

// consulta de hoje, daqui a alguns minutos, ja confirmada pela recepcao
async function consultaConfirmadaHoje(medicoId, pacienteId, minutos = 10) {
  const t = new Date(Date.now() + minutos * 60 * 1000 - 3 * 3600 * 1000);
  t.setUTCSeconds(0, 0);
  const inicio = t.toISOString().slice(0, 16) + ':00-03:00';
  const joana = await tokenDe('joana');
  const c = await chamar('POST', '/api/consultas', joana, { pacienteId, medicoId, inicio, tipo: 'PRIMEIRA', motivo: 'consulta pelo e2e' });
  await chamar('PATCH', `/api/consultas/${c._id}/confirmar`, joana, {});
  return c;
}

async function consulta(id) {
  return chamar('GET', '/api/consultas/' + id, await tokenDe('admin'));
}

// AAAA-MM-DD de daqui a n dias, no horario de Brasilia
function diaDaqui(n) {
  return new Date(Date.now() - 3 * 3600 * 1000 + n * 86400 * 1000).toISOString().slice(0, 10);
}

module.exports = { API, SEED, sufixo, criarMedico, criarFicha, criarPacienteComConta, consultaConfirmadaHoje, consulta, diaDaqui };
