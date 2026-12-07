const { api, login, get, post, put, patch } = require('./helpers/api');
const { contaNova, fichaNova } = require('./helpers/dados');

// cria uma secretaria nova e ja faz login com ela
async function secretariaNova(senha = 'Teste1234') {
  const dados = contaNova('SECRETARIA', { senha });
  const r = await post('admin', '/api/usuarios', dados);
  expect(r.status).toBe(201);
  const l = await login(dados.email, senha);
  return { id: r.body._id, email: dados.email, senha, token: l.body.token };
}

describe('RN04 / RF02 - ativar e desativar conta', () => {
  // CT-004
  test('conta desativada pelo admin nao consegue logar (DEF-001)', async () => {
    const u = await secretariaNova();
    const d = await patch('admin', `/api/usuarios/${u.id}/ativo`, { ativo: false });
    expect(d.status).toBe(200);
    const r = await login(u.email, u.senha);
    expect(r.status).not.toBe(200);
    expect(r.body.token).toBeUndefined();
  });

  test('token antigo de conta desativada perde o acesso (DEF-005)', async () => {
    const u = await secretariaNova();
    await patch('admin', `/api/usuarios/${u.id}/ativo`, { ativo: false });
    const r = await api().get('/api/consultas').set('Authorization', 'Bearer ' + u.token);
    expect([401, 403]).toContain(r.status);
  });

  test('conta reativada volta a logar', async () => {
    const u = await secretariaNova();
    await patch('admin', `/api/usuarios/${u.id}/ativo`, { ativo: false });
    await patch('admin', `/api/usuarios/${u.id}/ativo`, { ativo: true });
    const r = await login(u.email, u.senha);
    expect(r.status).toBe(200);
  });

  test('admin nao pode desativar a propria conta', async () => {
    const eu = await get('admin', '/api/perfil');
    const r = await patch('admin', `/api/usuarios/${eu.body._id}/ativo`, { ativo: false });
    expect(r.status).toBe(422);
    expect(r.body.erro).toBe('O administrador não pode desativar a própria conta');
  });
});

describe('RN01 - criacao de contas', () => {
  // CT-007
  test('admin cria conta de secretaria', async () => {
    const r = await post('admin', '/api/usuarios', contaNova('SECRETARIA'));
    expect(r.status).toBe(201);
    expect(r.body.perfil).toBe('SECRETARIA');
  });

  test('nao e possivel criar outro administrador', async () => {
    const r = await post('admin', '/api/usuarios', contaNova('ADMIN'));
    expect(r.status).toBe(400);
  });

  test('secretaria nao cria contas', async () => {
    const r = await post('joana', '/api/usuarios', contaNova('SECRETARIA'));
    expect(r.status).toBe(403);
    expect(r.body.erro).toBe('Apenas o administrador pode criar contas');
  });

  test('conta de paciente precisa de ficha', async () => {
    const r = await post('admin', '/api/usuarios', contaNova('PACIENTE'));
    expect(r.status).toBe(400);
  });

  // CT-008
  test('ficha sem conta recebe uma conta e nao recebe a segunda', async () => {
    const ficha = await post('joana', '/api/pacientes', fichaNova());
    expect(ficha.status).toBe(201);
    const primeira = await post('admin', '/api/usuarios', contaNova('PACIENTE', { pacienteId: ficha.body._id }));
    expect(primeira.status).toBe(201);
    const segunda = await post('admin', '/api/usuarios', contaNova('PACIENTE', { pacienteId: ficha.body._id }));
    expect(segunda.status).toBe(409);
    expect(segunda.body.erro).toBe('Esta ficha já tem uma conta de acesso');
  });

  test('ficha da Ana (que ja tem conta) nao recebe outra', async () => {
    const eu = await get('ana', '/api/pacientes/eu');
    const r = await post('admin', '/api/usuarios', contaNova('PACIENTE', { pacienteId: eu.body._id }));
    expect(r.status).toBe(409);
  });
});

describe('RN02 - e-mail unico', () => {
  // CT-009
  test.each(['joana.lima@medagenda.dev', 'JOANA.LIMA@medagenda.dev', 'Joana.Lima@MedAgenda.dev'])(
    'e-mail repetido %s da 409',
    async (email) => {
      const r = await post('admin', '/api/usuarios', contaNova('SECRETARIA', { email }));
      expect(r.status).toBe(409);
      expect(r.body.erro).toBe('E-mail já cadastrado');
    }
  );

  test('login nao diferencia maiusculas no e-mail', async () => {
    const r = await login('ANA.SOUZA@EMAIL.DEV', 'Paciente@2026');
    expect(r.status).toBe(200);
  });
});

describe('RN03 - regra de senha', () => {
  const SENHA_FRACA = 'senha: mínimo de 8 caracteres, com maiúscula, minúscula e número';

  // CT-010 (valor limite)
  test.each([
    ['Abcdef1', 7, 400],
    ['Abcdefg1', 8, 201],
    ['Abcdefgh1', 9, 201],
  ])('senha %s (%i caracteres) -> %i', async (senha, _tam, status) => {
    const r = await post('admin', '/api/usuarios', contaNova('SECRETARIA', { senha }));
    expect(r.status).toBe(status);
    if (status === 400) expect(r.body.detalhes).toContain(SENHA_FRACA);
  });

  // CT-011
  test.each([
    ['abcdefg1', 'sem maiuscula'],
    ['ABCDEFG1', 'sem minuscula'],
    ['Abcdefgh', 'sem numero'],
  ])('senha %s (%s) e recusada', async (senha) => {
    const r = await post('admin', '/api/usuarios', contaNova('SECRETARIA', { senha }));
    expect(r.status).toBe(400);
    expect(r.body.detalhes).toContain(SENHA_FRACA);
  });

  test('redefinicao pelo admin com senha fraca e recusada', async () => {
    const u = await secretariaNova();
    const r = await post('admin', `/api/usuarios/${u.id}/senha`, { senha: 'abc' });
    expect(r.status).toBe(400);
    expect(r.body.erro).toMatch(/mínimo de 8 caracteres, com maiúscula, minúscula e número/);
  });

  // CT-012
  test('troca da propria senha com senha atual errada', async () => {
    const u = await secretariaNova();
    const r = await api()
      .put('/api/perfil/senha')
      .set('Authorization', 'Bearer ' + u.token)
      .send({ senhaAtual: 'Errada1234', novaSenha: 'Nova12345' });
    expect(r.status).toBe(400);
    expect(r.body.erro).toBe('Senha atual incorreta');
  });

  test('troca da propria senha para uma senha fraca e recusada (DEF-006)', async () => {
    const u = await secretariaNova();
    const r = await api()
      .put('/api/perfil/senha')
      .set('Authorization', 'Bearer ' + u.token)
      .send({ senhaAtual: u.senha, novaSenha: 'fraca' });
    expect(r.status).toBe(400);
    // a senha antiga tem que continuar valendo
    const l = await login(u.email, u.senha);
    expect(l.status).toBe(200);
  });
});
