const { api, contas, login, get, post } = require('./helpers/api');
const { contaNova } = require('./helpers/dados');

describe('RF01 - login', () => {
  // CT-001
  test.each([
    ['admin', 'ADMIN'],
    ['joana', 'SECRETARIA'],
    ['helena', 'MEDICO'],
    ['ana', 'PACIENTE'],
  ])('login de %s devolve token e o perfil %s', async (nome, perfil) => {
    const [email, senha] = contas[nome];
    const r = await login(email, senha);
    expect(r.status).toBe(200);
    expect(r.body.token).toBeTruthy();
    expect(r.body.usuario.perfil).toBe(perfil);
  });

  // CT-002
  test('senha errada da 401', async () => {
    const r = await login('ana.souza@email.dev', 'x');
    expect(r.status).toBe(401);
    expect(r.body.erro).toBe('E-mail ou senha inválidos');
    expect(r.body.token).toBeUndefined();
  });

  test('e-mail e senha vazios da 400', async () => {
    const r = await api().post('/api/auth/login').send({});
    expect(r.status).toBe(400);
    expect(r.body.erro).toBe('Informe e-mail e senha');
  });
});

describe('RN04 - conta desativada', () => {
  // CT-003: pedro.santos ja vem desativado no seed
  test('conta desativada nao consegue entrar (DEF-001)', async () => {
    const [email, senha] = contas.pedro;
    const r = await login(email, senha);
    expect(r.status).not.toBe(200);
    expect(r.body.token).toBeUndefined();
  });
});

describe('RNF01 / RNF02 - token', () => {
  // CT-005
  test('rota protegida sem token da 401', async () => {
    const r = await api().get('/api/consultas');
    expect(r.status).toBe(401);
    expect(r.body.erro).toBe('Faça login para continuar');
  });

  test('token invalido da 401', async () => {
    const r = await api().get('/api/medicos').set('Authorization', 'Bearer abc.def.ghi');
    expect(r.status).toBe(401);
    expect(r.body.erro).toBe('Sessão expirada. Faça login novamente');
  });

  test('token vale por 8 horas', async () => {
    const [email, senha] = contas.admin;
    const r = await login(email, senha);
    const payload = JSON.parse(Buffer.from(r.body.token.split('.')[1], 'base64url').toString());
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
  });
});

describe('RNF02 - senha nunca aparece na resposta', () => {
  // CT-006
  const temSenha = (obj) => /"(senha|senhaHash|hash|password)"/i.test(JSON.stringify(obj));

  test('login', async () => {
    const [email, senha] = contas.admin;
    const r = await login(email, senha);
    expect(temSenha(r.body)).toBe(false);
  });

  test('lista de usuarios', async () => {
    const r = await get('admin', '/api/usuarios');
    expect(r.status).toBe(200);
    expect(temSenha(r.body)).toBe(false);
  });

  test('meu perfil', async () => {
    const r = await get('ana', '/api/perfil');
    expect(r.status).toBe(200);
    expect(temSenha(r.body)).toBe(false);
  });

  test('criacao de conta', async () => {
    const r = await post('admin', '/api/usuarios', contaNova('SECRETARIA'));
    expect(r.status).toBe(201);
    expect(temSenha(r.body)).toBe(false);
  });
});
