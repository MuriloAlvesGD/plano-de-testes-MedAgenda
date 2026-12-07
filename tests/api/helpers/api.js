const request = require('supertest');

const BASE = process.env.API_URL || 'http://localhost:3000';

// contas do seed (secao 2.2 da especificacao)
const contas = {
  admin: ['admin@medagenda.dev', 'Admin@2026'],
  helena: ['helena.costa@medagenda.dev', 'Medico@2026'],
  ricardo: ['ricardo.alves@medagenda.dev', 'Medico@2026'],
  marina: ['marina.duarte@medagenda.dev', 'Medico@2026'],
  joana: ['joana.lima@medagenda.dev', 'Secretaria@2026'],
  pedro: ['pedro.santos@medagenda.dev', 'Secretaria@2026'],
  ana: ['ana.souza@email.dev', 'Paciente@2026'],
  carlos: ['carlos.lima@email.dev', 'Paciente@2026'],
  fernanda: ['fernanda.rocha@email.dev', 'Paciente@2026'],
  luiza: ['luiza.costa@email.dev', 'Paciente@2026'],
};

const api = () => request(BASE);

function login(email, senha) {
  return api().post('/api/auth/login').send({ email, senha });
}

const tokens = {};
async function token(nome) {
  if (!tokens[nome]) {
    const [email, senha] = contas[nome];
    const r = await login(email, senha);
    if (r.status !== 200) throw new Error('login falhou para ' + nome + ': ' + r.status);
    tokens[nome] = r.body.token;
  }
  return tokens[nome];
}

// atalhos com o token ja no cabecalho
async function get(nome, rota) {
  return api().get(rota).set('Authorization', 'Bearer ' + (await token(nome)));
}
async function post(nome, rota, corpo) {
  return api().post(rota).set('Authorization', 'Bearer ' + (await token(nome))).send(corpo);
}
async function put(nome, rota, corpo) {
  return api().put(rota).set('Authorization', 'Bearer ' + (await token(nome))).send(corpo);
}
async function patch(nome, rota, corpo) {
  return api().patch(rota).set('Authorization', 'Bearer ' + (await token(nome))).send(corpo);
}

module.exports = { api, contas, login, token, get, post, put, patch };
