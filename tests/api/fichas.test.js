const { get, post } = require('./helpers/api');
const { fichaNova, contaNova, gerarCpf } = require('./helpers/dados');

function hojeIso(somaDias = 0) {
  const d = new Date(Date.now() - 3 * 3600 * 1000 + somaDias * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

describe('RN05 - nome da ficha', () => {
  // CT-013 (valor limite)
  test.each([
    [2, 400],
    [3, 201],
    [120, 201],
    [121, 400],
  ])('nome com %i caracteres -> %i', async (tam, status) => {
    const r = await post('joana', '/api/pacientes', fichaNova({ nome: 'A'.repeat(tam) }));
    expect(r.status).toBe(status);
    if (status === 400) expect(r.body.detalhes).toContain('nome: de 3 a 120 caracteres');
  });
});

describe('RN05 - cpf', () => {
  // CT-014
  test('cpf valido e aceito', async () => {
    const r = await post('joana', '/api/pacientes', fichaNova());
    expect(r.status).toBe(201);
  });

  test('cpf repetido e recusado (DEF-007)', async () => {
    const cpf = gerarCpf();
    const a = await post('joana', '/api/pacientes', fichaNova({ cpf }));
    expect(a.status).toBe(201);
    const b = await post('joana', '/api/pacientes', fichaNova({ cpf }));
    expect(b.status).toBe(409);
  });

  test.each(['529.982.247-24', '111.111.111-11'])('cpf invalido %s e recusado (DEF-008)', async (cpf) => {
    const r = await post('joana', '/api/pacientes', fichaNova({ cpf }));
    expect(r.status).toBe(400);
  });
});

describe('RN05 - data de nascimento', () => {
  // CT-015
  test('sem data de nascimento da 400', async () => {
    const r = await post('joana', '/api/pacientes', fichaNova({ dataNascimento: '' }));
    expect(r.status).toBe(400);
    expect(r.body.detalhes).toContain('dataNascimento: data inválida');
  });

  test('nascido hoje e aceito', async () => {
    const r = await post('joana', '/api/pacientes', fichaNova({ dataNascimento: hojeIso() }));
    expect(r.status).toBe(201);
  });

  test.each([hojeIso(1), '2030-01-01'])('nascimento no futuro (%s) e recusado (DEF-009)', async (data) => {
    const r = await post('joana', '/api/pacientes', fichaNova({ dataNascimento: data }));
    expect(r.status).toBe(400);
  });
});

describe('RN05 - telefone e convenio', () => {
  // CT-016
  test('sem convenio a ficha fica como Particular', async () => {
    const r = await post('joana', '/api/pacientes', fichaNova({ telefone: '(83) 99999-1111' }));
    expect(r.status).toBe(201);
    expect(r.body.convenio).toBe('Particular');
  });

  test('telefone sem mascara e recusado (DEF-010)', async () => {
    const r = await post('joana', '/api/pacientes', fichaNova({ telefone: '83999991111' }));
    expect(r.status).toBe(400);
  });
});

describe('RF03 - busca de fichas', () => {
  // CT-017
  const nomes = (r) => r.body.map((p) => p.nome);

  test('busca por nome', async () => {
    const r = await get('joana', '/api/pacientes?busca=roberto');
    expect(r.status).toBe(200);
    expect(nomes(r)).toContain('Roberto Farias');
  });

  test.each(['123.456.700-88', '12345670088'])('busca pelo cpf %s acha a Ana (DEF-011)', async (cpf) => {
    const r = await get('joana', '/api/pacientes?busca=' + encodeURIComponent(cpf));
    expect(r.status).toBe(200);
    expect(nomes(r)).toContain('Ana Beatriz Souza');
  });
});

describe('RN06 - cadastro de medico', () => {
  // CT-018
  let crm = 70000 + Math.floor(Math.random() * 20000);
  function medicoNovo(extra = {}) {
    crm++;
    return contaNova('MEDICO', {
      crm: 'CRM/PB ' + crm,
      especialidade: 'Clinica Geral',
      valorConsulta: 150,
      duracaoConsulta: 30,
      agenda: [{ diaSemana: 1, inicio: '08:00', fim: '12:00' }],
      ...extra,
    });
  }

  test('crm sem o formato CRM/UF e recusado', async () => {
    const r = await post('admin', '/api/usuarios', medicoNovo({ crm: '12345' }));
    expect(r.status).toBe(400);
    expect(r.body.detalhes).toContain('crm: formato CRM/UF 12345');
  });

  test('duracao de 25 minutos e recusada', async () => {
    const r = await post('admin', '/api/usuarios', medicoNovo({ duracaoConsulta: 25 }));
    expect(r.status).toBe(400);
    expect(r.body.detalhes).toContain('duracaoConsulta: 15, 20, 30, 40 ou 60 minutos');
  });

  test.each([15, 20, 30, 40, 60])('duracao de %i minutos e aceita', async (duracaoConsulta) => {
    const r = await post('admin', '/api/usuarios', medicoNovo({ duracaoConsulta }));
    expect(r.status).toBe(201);
  });

  test('valor da consulta 0 e recusado', async () => {
    const r = await post('admin', '/api/usuarios', medicoNovo({ valorConsulta: 0 }));
    expect(r.status).toBe(400);
    expect(r.body.detalhes).toContain('valorConsulta: maior que zero');
  });

  test('valor da consulta 0,01 e aceito', async () => {
    const r = await post('admin', '/api/usuarios', medicoNovo({ valorConsulta: 0.01 }));
    expect(r.status).toBe(201);
  });
});
