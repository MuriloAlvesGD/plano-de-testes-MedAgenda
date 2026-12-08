// RNF03: 50 usuarios ao mesmo tempo nos horarios livres e na agenda do dia
// limites do plano: p95 < 800 ms e menos de 1% de erro
import http from 'k6/http';
import { check, sleep } from 'k6';

const API = __ENV.API_URL || 'http://localhost:3000';

export const options = {
  scenarios: {
    pico: {
      executor: 'ramping-vus',
      stages: [
        { duration: '15s', target: 50 },
        { duration: '45s', target: 50 },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<800'],
    http_req_failed: ['rate<0.01'],
    'http_req_duration{rota:horarios}': ['p(95)<800'],
    'http_req_duration{rota:agenda}': ['p(95)<800'],
  },
};

function entrar(email, senha) {
  const r = http.post(`${API}/api/auth/login`, JSON.stringify({ email, senha }), {
    headers: { 'Content-Type': 'application/json' },
  });
  return r.json('token');
}

// dia de hoje no horario de Brasilia
function hoje() {
  return new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
}

export function setup() {
  const paciente = entrar('ana.souza@email.dev', 'Paciente@2026');
  const joana = entrar('joana.lima@medagenda.dev', 'Secretaria@2026');
  const medicos = http.get(`${API}/api/medicos`, { headers: { Authorization: 'Bearer ' + paciente } }).json();
  return { paciente, joana, medicos: medicos.map((m) => m._id) };
}

export default function (dados) {
  const medico = dados.medicos[Math.floor(Math.random() * dados.medicos.length)];
  const h = http.get(`${API}/api/medicos/${medico}/horarios?data=${hoje()}`, {
    headers: { Authorization: 'Bearer ' + dados.paciente },
    tags: { rota: 'horarios' },
  });
  check(h, { 'horarios 200': (r) => r.status === 200 });

  const a = http.get(`${API}/api/consultas?data=${hoje()}`, {
    headers: { Authorization: 'Bearer ' + dados.joana },
    tags: { rota: 'agenda' },
  });
  check(a, { 'agenda 200': (r) => r.status === 200 });

  sleep(1);
}
