const assert = require('assert');
const { execSync } = require('child_process');
const path = require('path');
const { BeforeAll, Given, When, Then, setDefaultTimeout } = require('@cucumber/cucumber');
const { API, chamar, login, sufixo, gerarCpf, daqui } = require('./api');

setDefaultTimeout(30 * 1000);
const MIN = 60 * 1000;
const DIA = 24 * 60 * MIN;
const SENHAS = { 'joana.lima@medagenda.dev': 'Secretaria@2026', 'admin@medagenda.dev': 'Admin@2026' };

BeforeAll({ timeout: 180 * 1000 }, async () => {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(API + '/api/saude')).ok) break;
    } catch (e) {
      // api ainda subindo
    }
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  if (!process.env.SEM_SEED) {
    execSync('docker compose exec -T api npm run seed', { cwd: path.resolve(__dirname, '../../..'), stdio: 'ignore' });
  }
});

async function novoMedico(admin) {
  const agenda = [];
  for (let dia = 0; dia <= 6; dia++) agenda.push({ diaSemana: dia, inicio: '00:00', fim: '23:59' });
  const dados = {
    nome: 'Dr. BDD ' + sufixo(),
    email: `medico.bdd.${sufixo()}@medagenda.dev`,
    telefone: '(83) 99999-0000',
    senha: 'Teste1234',
    perfil: 'MEDICO',
    crm: 'CRM/PB ' + (30000 + Math.floor(Math.random() * 60000)),
    especialidade: 'Clinica Geral',
    valorConsulta: 200,
    duracaoConsulta: 15,
    agenda,
  };
  const r = await chamar('POST', '/api/usuarios', admin, dados);
  assert.strictEqual(r.status, 201);
  return { id: r.body._id, token: await login(dados.email, dados.senha) };
}

const real = (v) => 'R$ ' + v.toFixed(2).replace('.', ',');

Given('que estou logado como {string}', async function (email) {
  this.token = await login(email, SENHAS[email]);
});

Given('que a clínica tem os médicos A e B atendendo todos os dias por R$ {int},00', async function (valor) {
  const admin = await login('admin@medagenda.dev', SENHAS['admin@medagenda.dev']);
  this.medicos = { A: await novoMedico(admin), B: await novoMedico(admin) };
  assert.strictEqual(valor, 200);
});

Given('que o paciente tem uma ficha nova', async function () {
  const r = await chamar('POST', '/api/pacientes', this.token, {
    nome: 'Paciente BDD ' + sufixo(),
    cpf: gerarCpf(),
    dataNascimento: '1990-05-10',
    telefone: '(83) 99999-1234',
  });
  assert.strictEqual(r.status, 201);
  this.paciente = r.body._id;
});

// a consulta anterior e de hoje, entao o retorno fica N dias depois dela
Given('que o paciente tem uma consulta {string} hoje com o médico A', async function (situacao) {
  const med = this.medicos.A;
  const c = await chamar('POST', '/api/consultas', this.token, {
    pacienteId: this.paciente, medicoId: med.id, inicio: daqui(10 * MIN), tipo: 'PRIMEIRA', motivo: 'bdd',
  });
  assert.strictEqual(c.status, 201);
  const id = c.body._id;
  this.inicioAnterior = new Date(c.body.inicio).getTime();
  if (situacao === 'CANCELADA') {
    await chamar('PATCH', `/api/consultas/${id}/cancelar`, this.token, { motivo: 'bdd' });
  } else {
    await chamar('PATCH', `/api/consultas/${id}/confirmar`, this.token, {});
    await chamar('PATCH', `/api/consultas/${id}/iniciar`, med.token, {});
    await chamar('PUT', `/api/consultas/${id}/prontuario`, med.token, {
      queixa: 'dor', anamnese: 'bdd', diagnostico: 'cefaleia', conduta: 'repouso', prescricao: [], atestadoDias: 0,
    });
    await chamar('PATCH', `/api/consultas/${id}/finalizar`, med.token, {});
  }
  const atual = await chamar('GET', `/api/consultas/${id}`, this.token);
  assert.strictEqual(atual.body.status, situacao);
});

async function agendar(world, tipo, medico, ms) {
  world.resposta = await chamar('POST', '/api/consultas', world.token, {
    pacienteId: world.paciente, medicoId: world.medicos[medico].id, inicio: daqui(ms), tipo, motivo: 'bdd',
  });
}

When('eu agendo um {string} com o médico {word} para {int} dias depois dessa consulta', async function (tipo, medico, dias) {
  await agendar(this, tipo, medico, this.inicioAnterior - Date.now() + dias * DIA);
});

When('eu agendo um {string} com o médico {word} para {int} dias depois de hoje', async function (tipo, medico, dias) {
  await agendar(this, tipo, medico, dias * DIA);
});

When('eu agendo uma {string} consulta com o médico {word} para {int} dias depois de hoje', async function (tipo, medico, dias) {
  await agendar(this, tipo, medico, dias * DIA);
});

Then('a API responde {int}', function (status) {
  assert.strictEqual(this.resposta.status, status, JSON.stringify(this.resposta.body));
});

Then('o valor da consulta é {string}', function (valor) {
  if (valor === '-') return;
  assert.strictEqual(real(this.resposta.body.valor), valor);
});

Then('nenhuma consulta nova aparece na agenda do médico {word}', async function (medico) {
  const r = await chamar('GET', '/api/consultas', this.token);
  const doMedico = r.body.filter((c) => (c.medico._id || c.medico) === this.medicos[medico].id);
  assert.strictEqual(doMedico.length, 0);
});
