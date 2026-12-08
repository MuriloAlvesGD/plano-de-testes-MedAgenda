// chamadas a api usadas pelos passos
const API = process.env.API_URL || 'http://localhost:3000';

async function chamar(metodo, rota, token, corpo) {
  const r = await fetch(API + rota, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

async function login(email, senha) {
  const r = await chamar('POST', '/api/auth/login', null, { email, senha });
  if (r.status !== 200) throw new Error('login falhou para ' + email);
  return r.body.token;
}

let contador = 0;
const sufixo = () => Date.now().toString(36) + ++contador;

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

// "agora + ms" no formato que a api recebe, horario de Brasilia
function daqui(ms) {
  const t = new Date(Date.now() + ms - 3 * 3600 * 1000);
  t.setUTCSeconds(0, 0);
  return t.toISOString().slice(0, 16) + ':00-03:00';
}

module.exports = { API, chamar, login, sufixo, gerarCpf, daqui };
