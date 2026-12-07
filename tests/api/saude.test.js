const { api } = require('./helpers/api');

// criterio de entrada ENT-02 do plano
test('API responde em /api/saude', async () => {
  const r = await api().get('/api/saude');
  expect(r.status).toBe(200);
  expect(r.body).toEqual({ status: 'ok', servico: 'medagenda-api' });
});
