# Casos de Teste - MedAgenda

São 55 casos, dentro da faixa de 50 a 55 que o critério de saída SAI-01 pede. Todos
seguem o mesmo modelo: ID, requisito, título, técnica, pré-condições, passos, resultado
esperado, resultado obtido, situação e evidência.

Os casos foram escritos e automatizados entre 07/12/2026 09:56 e 08/12/2026 17:20
(horário de Brasília, pela data dos commits da pasta `tests/`). A execução oficial foi
em 08/12/2026, das 17:21 às 17:31, no CI do PR #61, com os dados restaurados pelo
`npm run seed`:
https://github.com/MuriloAlvesGD/plano-de-testes-MedAgenda/actions/runs/48152729592

O resultado obtido, a situação e a evidência de cada caso saíram dessa execução. Quando o
caso falhou, ele aponta para a issue do defeito, que tem o link do run em que a falha
apareceu.

## Convenções

- **Pré-condição padrão:** sistema no ar com `docker compose up --build -d` e dados
  restaurados com `docker compose exec api npm run seed` antes de cada caso.
- **Perfis:** admin (`admin@medagenda.dev`), joana (secretária), pedro (secretário
  desativado), helena / ricardo / marina (médicos), ana / carlos / fernanda / luiza
  (pacientes), todos criados pelo `npm run seed`.
- **Datas relativas:** como o seed gera as consultas a partir do dia em que roda, os
  casos usam datas calculadas na hora do teste:
  - **SEG** = próxima segunda-feira; **TER** = próxima terça-feira; e assim por diante.
  - **H** = data e hora em que o teste é executado.
- Horários sempre no horário de Brasília (UTC-3).
- **Via:** API = chamada direta na API; UI = pela interface web; as duas quando indicado.
- **Dados próprios na automação:** nos testes automatizados, quando o caso altera um
  paciente, conta ou agenda do seed, o teste cria os próprios dados (ficha nova, conta
  nova ou médico novo com a mesma agenda da Dra. Helena). Assim um teste não depende
  do outro nem do dia em que roda. Na execução manual vale o paciente ou a conta
  citada no caso.

## Técnicas usadas

| Técnica | Casos |
|---|---|
| Partição de equivalência | CT-001, CT-002, CT-003, CT-008, CT-009, CT-011, CT-012, CT-014, CT-016, CT-017, CT-018, CT-019, CT-020, CT-023, CT-036, CT-039, CT-051 |
| Análise de valor limite | CT-010, CT-013, CT-015, CT-018, CT-022, CT-026, CT-027, CT-029, CT-034, CT-036, CT-049 |
| Tabela de decisão | CT-007, CT-028, CT-037, CT-040, CT-041, CT-042, CT-043, CT-044, CT-045 |
| Transição de estados | CT-004, CT-024, CT-030, CT-031, CT-032, CT-033, CT-038 |
| Suposição de erro | CT-005, CT-006, CT-021, CT-023, CT-025, CT-035, CT-047, CT-052, CT-053, CT-054 |
| Exploratório (charters) | CT-046, CT-048, CT-050, CT-051 (vieram das sessões em `exploratorios.md`) |
| Suítes não funcionais | CT-055 (k6, axe e checklist manual no Brave) |

### Partição de equivalência — exemplo aplicado (RN05 — ficha de paciente)

Divide as entradas possíveis em classes que o sistema deve tratar da mesma forma, testando um representante de cada classe válida e inválida:

| Classe | Exemplo de valor | Resultado esperado | Caso |
|---|---|---|---|
| Válida: CPF com dígitos verificadores corretos e ainda não cadastrado | CPF válido gerado no teste | Ficha criada (API: 201) | CT-014 |
| Inválida: CPF com dígitos verificadores incorretos | `123.456.789-00` | Recusado (API: 400) | CT-014 |
| Inválida: CPF já cadastrado em outro paciente | CPF repetido | Recusado por conflito (API: 409) | CT-014 |
| Inválida: formato errado ou campo vazio | `123.ABC.789-0` / vazio | Recusado (API: 400) | CT-014 |
| Válida: telefone na máscara `(83) 99999-9999` | `(83) 99999-1234` | Ficha criada (API: 201) | CT-016 |
| Inválida: telefone fora do formato | `83999991234` | Recusado (API: 400) | CT-016 |

### Análise de valor limite — exemplos aplicados (RN05, RN08, RN09, RN12 e RN13)

Testa o próprio limite, um passo para dentro e um passo para fora das faixas e prazos permitidos:

| Regra | Limite | Valores testados (fora / limite / dentro) | Resultado esperado | Caso |
|---|---|---|---|---|
| RN13 (dias de atestado) | Inteiro de `0` a `15` | `-1`, `0`, `1`, `14`, `15`, `16` | `-1` e `16` recusados (400); `0`, `1`, `14`, `15` aceitos | CT-036 |
| RN05 (nome do paciente) | `3` a `120` caracteres | `2`, `3`, `120`, `121` caracteres | `2` e `121` recusados (400); `3` e `120` aceitos | CT-013 |
| RN08 (antecedência no portal) | Mínimo `2 horas` | `1h59`, `2h00`, `2h01` | `1h59` recusado (422); `2h00` e `2h01` aceitos | CT-026 |
| RN09 (consultas futuras ativas) | Máximo `3` consultas | `3ª` e `4ª` consulta futura ativa | `3ª` aceita (201); `4ª` recusada (422) | CT-027 |
| RN12 (cancelamento pelo paciente) | Até `24 horas` antes | `23h59` e `24h01` antes do horário | `23h59` recusado (422); `24h01` aceito | CT-034 |

### Tabela de decisão 1 - quem pode fazer o quê com uma consulta (matriz de permissões)

| Ação | Admin | Secretária | Médico da consulta | Outro médico | Paciente dono | Outro paciente | Sem login |
|---|---|---|---|---|---|---|---|
| Agendar | Sim | Sim | Não (403) | Não (403) | Só para si | Só para si | 401 |
| Confirmar / registrar falta | Sim | Sim | Não (403) | Não (403) | Não (403) | Não (403) | 401 |
| Cancelar | Sim | Sim | Não (403) | Não (403) | Sim (RN12) | Não (403) | 401 |
| Iniciar / prontuário / finalizar | Não (403) | Não (403) | Sim | Não (403) | Não (403) | Não (403) | 401 |
| Ver prontuário | Sim | Não | Sim | Não | Sim | Não | 401 |
| Baixar PDFs | Sim | Não (403) | Sim | Não (403) | Sim | Não (403) | 401 |

### Tabela de decisão 2 - retorno gratuito (RN10)

| Condição | R1 | R2 | R3 | R4 |
|---|---|---|---|---|
| Tipo pedido é Retorno | S | S | S | S |
| Tem consulta **realizada** com o **mesmo médico** | S | S | N | N |
| Essa consulta foi nos 30 dias anteriores à data do retorno | S | N | - | - |
| Ação: agendamento aceito com valor R$ 0,00 | X | | | |
| Ação: agendamento recusado (422) | | X | X | X |

(R4 = só existe consulta realizada com outro médico, ou a anterior foi cancelada/falta.)

### Transições de estado da consulta (RN11)

![Diagrama de estados da consulta (RN11)](diagramas/diagrama-estados-consulta.png)

Figura 1. Diagrama de estados do ciclo de vida da consulta. As setas são as transições
válidas, com quem pode fazer cada uma e a condição de guarda. Realizada, Cancelada e
Faltou são estados finais. As transições inválidas estão na tabela abaixo (CT-030 a CT-033).

| De \ Para | Confirmada | Em atendimento | Realizada | Cancelada | Faltou |
|---|---|---|---|---|---|
| Agendada | Válida (recepção) | Inválida | Inválida | Válida | Válida após o horário |
| Confirmada | - | Válida (médico, no dia) | Inválida | Válida | Válida após o horário |
| Em atendimento | Inválida | - | Válida (com diagnóstico) | Inválida | Inválida |
| Realizada | Inválida | Inválida | - | Inválida | Inválida |
| Cancelada | Inválida | Inválida | Inválida | - | Inválida |
| Faltou | Inválida | Inválida | Inválida | Inválida | - |

---

## 1. Login e contas (RF01, RF02, RN01 a RN04)

### CT-001
| Campo | Valor |
|---|---|
| ID | CT-001 |
| Requisito | RF01, RF10 |
| Título | Login com credenciais válidas abre o painel do perfil |
| Técnica | Partição de equivalência (uma conta válida por perfil) |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. Abrir http://localhost:8080<br>2. Entrar com admin, joana, helena e ana (uma de cada vez)<br>3. Clicar em Sair |
| Resultado esperado | Cada login abre o painel inicial do perfil com as informações do dia (API: 200 com token). Sair volta para a tela de login |
| Resultado obtido | Os 4 perfis recebem 200 com token e abrem o painel do perfil. Sair volta para o login |
| Situação | Passou |
| Evidência | tests/api/auth.test.js; E2E LoginPage em todos os fluxos |

### CT-002
| Campo | Valor |
|---|---|
| ID | CT-002 |
| Requisito | RF01, RNF01, RNF07 |
| Título | Login com senha errada ou campos vazios é recusado |
| Técnica | Partição de equivalência (senha inválida, campos vazios) |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. POST /api/auth/login com ana.souza@email.dev e senha "x"<br>2. POST /api/auth/login sem e-mail e senha<br>3. Repetir o passo 1 pela tela de login |
| Resultado esperado | Passo 1: 401 "E-mail ou senha inválidos". Passo 2: 400 "Informe e-mail e senha". Passo 3: mensagem em português perto do botão Entrar |
| Resultado obtido | 401 "E-mail ou senha inválidos" e 400 "Informe e-mail e senha". Na tela a mensagem aparece perto do Entrar |
| Situação | Passou |
| Evidência | tests/api/auth.test.js |

### CT-003
| Campo | Valor |
|---|---|
| ID | CT-003 |
| Requisito | RN04 |
| Título | Conta desativada não consegue entrar no sistema |
| Técnica | Partição de equivalência (conta inativa) |
| Pré-condições | Dados iniciais (pedro.santos já vem desativado) |
| Passos / entrada | 1. POST /api/auth/login com pedro.santos@medagenda.dev / Secretaria@2026<br>2. Tentar o mesmo login pela tela |
| Resultado esperado | Login recusado, sem token, com mensagem em português. Nenhuma tela interna abre |
| Resultado obtido | Conta desativada do pedro faz login e recebe token |
| Situação | Falhou |
| Evidência | tests/api/auth.test.js; DEF-001 (#7) |

### CT-004
| Campo | Valor |
|---|---|
| ID | CT-004 |
| Requisito | RF02, RN04 |
| Título | Admin desativa e reativa uma conta, mas não a própria |
| Técnica | Transição de estados (ativa -> inativa -> ativa) |
| Pré-condições | Dados iniciais; logado como admin. Na automação, a conta desativada é uma secretária nova em vez da luiza |
| Passos / entrada | 1. Logar como luiza e guardar o token<br>2. Admin: PATCH /api/usuarios/{id da luiza}/ativo com ativo=false<br>3. Tentar novo login da luiza<br>4. Usar o token antigo da luiza em GET /api/consultas<br>5. Admin reativa a luiza e ela loga de novo<br>6. Admin: PATCH /api/usuarios/{id do admin}/ativo com ativo=false |
| Resultado esperado | Passos 3 e 4 recusados (conta desativada perde o acesso). Passo 5 funciona. Passo 6: 422 "O administrador não pode desativar a própria conta" |
| Resultado obtido | Login da conta desativada é aceito e o token antigo continua funcionando. Reativar funciona e o admin não desativa a própria conta (422) |
| Situação | Falhou |
| Evidência | tests/api/contas.test.js; DEF-001 (#7), DEF-005 (#17) |

### CT-005
| Campo | Valor |
|---|---|
| ID | CT-005 |
| Requisito | RNF01, RNF02 |
| Título | Rota protegida sem token, com token inválido e validade do token |
| Técnica | Suposição de erro |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. GET /api/consultas sem cabeçalho Authorization<br>2. GET /api/medicos com "Bearer abc.def.ghi"<br>3. Fazer login e decodificar o token (campos iat e exp) |
| Resultado esperado | Passo 1: 401 "Faça login para continuar". Passo 2: 401 "Sessão expirada. Faça login novamente". Passo 3: exp - iat = 28800 s (8 horas) |
| Resultado obtido | 401 sem token e com token inválido, com as mensagens esperadas. exp - iat = 28800 s |
| Situação | Passou |
| Evidência | tests/api/auth.test.js |

### CT-006
| Campo | Valor |
|---|---|
| ID | CT-006 |
| Requisito | RNF02 |
| Título | Senha nunca aparece nas respostas da API |
| Técnica | Suposição de erro |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. POST /api/auth/login (admin)<br>2. GET /api/usuarios (admin)<br>3. GET /api/perfil (ana)<br>4. POST /api/usuarios criando uma secretária nova |
| Resultado esperado | Nenhuma resposta traz campo de senha ou hash (senha, senhaHash, hash) |
| Resultado obtido | Nenhuma resposta traz senha ou hash |
| Situação | Passou |
| Evidência | tests/api/auth.test.js |

### CT-007
| Campo | Valor |
|---|---|
| ID | CT-007 |
| Requisito | RN01, RF02, Matriz de permissões |
| Título | Só o admin cria contas e nunca cria outro administrador |
| Técnica | Tabela de decisão (perfil que cria x perfil criado) |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. Admin cria conta SECRETARIA (sec.teste@medagenda.dev, senha Teste1234)<br>2. Admin tenta criar conta com perfil ADMIN<br>3. joana tenta criar conta SECRETARIA<br>4. Admin cria conta PACIENTE sem informar a ficha |
| Resultado esperado | Passo 1: 201. Passo 2: 400 (perfil só MEDICO, SECRETARIA ou PACIENTE). Passo 3: 403 "Apenas o administrador pode criar contas". Passo 4: 400 pedindo vínculo com ficha |
| Resultado obtido | Admin cria (201), perfil ADMIN 400, secretária 403, paciente sem ficha 400 |
| Situação | Passou |
| Evidência | tests/api/contas.test.js; E2E admin-cria-conta.spec.js |

### CT-008
| Campo | Valor |
|---|---|
| ID | CT-008 |
| Requisito | RN01 |
| Título | Ficha de paciente tem no máximo uma conta |
| Técnica | Partição de equivalência (ficha sem conta, ficha com conta) |
| Pré-condições | Dados iniciais; logado como admin. Na automação, a ficha "sem conta" é uma ficha nova em vez da do Roberto |
| Passos / entrada | 1. Criar conta PACIENTE ligada à ficha do Roberto Farias (sem conta)<br>2. Criar outra conta PACIENTE ligada à mesma ficha<br>3. Criar conta PACIENTE ligada à ficha da Ana (já tem conta) |
| Resultado esperado | Passo 1: 201. Passos 2 e 3: 409 "Esta ficha já tem uma conta de acesso" |
| Resultado obtido | Primeira conta 201, segunda e terceira 409 "Esta ficha já tem uma conta de acesso" |
| Situação | Passou |
| Evidência | tests/api/contas.test.js |

### CT-009
| Campo | Valor |
|---|---|
| ID | CT-009 |
| Requisito | RN02, RNF01 |
| Título | E-mail repetido é recusado sem diferenciar maiúsculas |
| Técnica | Partição de equivalência (igual, caixa diferente) |
| Pré-condições | Dados iniciais; logado como admin |
| Passos / entrada | 1. Criar conta com e-mail joana.lima@medagenda.dev<br>2. Criar conta com JOANA.LIMA@medagenda.dev<br>3. Logar como ANA.SOUZA@EMAIL.DEV / Paciente@2026 |
| Resultado esperado | Passos 1 e 2: 409 "E-mail já cadastrado". Passo 3: login funciona (e-mail sem diferenciar caixa) |
| Resultado obtido | 409 "E-mail já cadastrado" também com maiúsculas; login sem diferenciar caixa |
| Situação | Passou |
| Evidência | tests/api/contas.test.js |

### CT-010
| Campo | Valor |
|---|---|
| ID | CT-010 |
| Requisito | RN03 |
| Título | Senha com 7 e 8 caracteres na criação de conta |
| Técnica | Análise de valor limite (7, 8, 9 caracteres) |
| Pré-condições | Dados iniciais; logado como admin |
| Passos / entrada | Criar contas SECRETARIA com as senhas: "Abcdef1" (7), "Abcdefg1" (8), "Abcdefgh1" (9) |
| Resultado esperado | 7 caracteres: 400 "senha: mínimo de 8 caracteres, com maiúscula, minúscula e número". 8 e 9: 201 |
| Resultado obtido | 7 caracteres 400 com a mensagem da regra; 8 e 9 caracteres 201 |
| Situação | Passou |
| Evidência | tests/api/contas.test.js |

### CT-011
| Campo | Valor |
|---|---|
| ID | CT-011 |
| Requisito | RN03 |
| Título | Senha sem maiúscula, sem minúscula ou sem número é recusada |
| Técnica | Partição de equivalência |
| Pré-condições | Dados iniciais; logado como admin. Na automação, a redefinição é feita numa secretária nova em vez da joana |
| Passos / entrada | 1. Criar conta com "abcdefg1", "ABCDEFG1" e "Abcdefgh"<br>2. Redefinir a senha da joana (POST /api/usuarios/{id}/senha) para "abc" |
| Resultado esperado | Todas recusadas com 400 e mensagem explicando a regra |
| Resultado obtido | Senhas sem maiúscula, minúscula ou número recusadas com 400 |
| Situação | Passou |
| Evidência | tests/api/contas.test.js |

### CT-012
| Campo | Valor |
|---|---|
| ID | CT-012 |
| Requisito | RN03, RF14 |
| Título | Troca da própria senha exige senha atual correta e senha forte |
| Técnica | Partição de equivalência |
| Pré-condições | Dados iniciais; logado como carlos. Na automação, a troca é feita por uma secretária nova |
| Passos / entrada | 1. PUT /api/perfil/senha com senhaAtual errada e novaSenha "Nova12345"<br>2. PUT /api/perfil/senha com senhaAtual correta e novaSenha "fraca"<br>3. Repetir pela página Meu perfil |
| Resultado esperado | Passo 1: 400 "Senha atual incorreta". Passo 2: 400 (senha fraca). A senha continua Paciente@2026 |
| Resultado obtido | Senha atual errada é recusada (400), mas a troca aceita senha fraca |
| Situação | Falhou |
| Evidência | tests/api/contas.test.js; DEF-006 (#18) |

## 2. Fichas de pacientes e médicos (RF03, RN05, RN06)

### CT-013
| Campo | Valor |
|---|---|
| ID | CT-013 |
| Requisito | RN05 |
| Título | Nome da ficha entre 3 e 120 caracteres |
| Técnica | Análise de valor limite (2, 3, 120, 121) |
| Pré-condições | Dados iniciais; logado como joana |
| Passos / entrada | Cadastrar fichas (CPF válido diferente em cada) com nome de 2, 3, 120 e 121 caracteres |
| Resultado esperado | 2 e 121: 400 "nome: de 3 a 120 caracteres". 3 e 120: 201 |
| Resultado obtido | 2 e 121 caracteres 400; 3 e 120 caracteres 201 |
| Situação | Passou |
| Evidência | tests/api/fichas.test.js |

### CT-014
| Campo | Valor |
|---|---|
| ID | CT-014 |
| Requisito | RN05, RNF01 |
| Título | CPF com dígito errado ou repetido é recusado |
| Técnica | Partição de equivalência (válido, dígito errado, todos iguais, repetido) |
| Pré-condições | Dados iniciais; logado como joana |
| Passos / entrada | 1. Cadastrar ficha com CPF 529.982.247-25 (válido)<br>2. Cadastrar outra ficha com o mesmo CPF<br>3. Cadastrar ficha com 529.982.247-24 (dígito errado)<br>4. Cadastrar ficha com 111.111.111-11 |
| Resultado esperado | Passo 1: 201. Passo 2: 409 (CPF já cadastrado). Passos 3 e 4: 400 (CPF inválido) |
| Resultado obtido | CPF repetido e CPF com dígito errado são aceitos (201) |
| Situação | Falhou |
| Evidência | tests/api/fichas.test.js; DEF-007 (#20), DEF-008 (#21) |

### CT-015
| Campo | Valor |
|---|---|
| ID | CT-015 |
| Requisito | RN05 |
| Título | Data de nascimento obrigatória e não posterior a hoje |
| Técnica | Análise de valor limite (hoje, amanhã) |
| Pré-condições | Dados iniciais; logado como joana |
| Passos / entrada | Cadastrar fichas com nascimento: vazio, hoje, amanhã, 01/01/2030 |
| Resultado esperado | Vazio: 400. Hoje: 201. Amanhã e 2030: 400 |
| Resultado obtido | Vazio 400 e hoje 201, mas data no futuro é aceita (201) |
| Situação | Falhou |
| Evidência | tests/api/fichas.test.js; DEF-009 (#22) |

### CT-016
| Campo | Valor |
|---|---|
| ID | CT-016 |
| Requisito | RN05 |
| Título | Telefone no formato (83) 99999-9999 e convênio Particular por padrão |
| Técnica | Partição de equivalência |
| Pré-condições | Dados iniciais; logado como joana |
| Passos / entrada | 1. Cadastrar ficha com telefone "(83) 99999-1111" sem informar convênio<br>2. Cadastrar ficha com telefone "83999991111" |
| Resultado esperado | Passo 1: 201 com convenio = "Particular". Passo 2: 400 (formato de telefone) |
| Resultado obtido | Convênio Particular por padrão ok, mas telefone fora do formato é aceito (201) |
| Situação | Falhou |
| Evidência | tests/api/fichas.test.js; DEF-010 (#23) |

### CT-017
| Campo | Valor |
|---|---|
| ID | CT-017 |
| Requisito | RF03 |
| Título | Busca de ficha por nome e por CPF |
| Técnica | Partição de equivalência (nome, CPF com máscara, CPF só números) |
| Pré-condições | Dados iniciais; logado como joana |
| Passos / entrada | 1. Buscar "roberto"<br>2. Buscar "123.456.700-88"<br>3. Buscar "12345670088"<br>4. Repetir pela tela Pacientes |
| Resultado esperado | Passo 1: Roberto Farias. Passos 2 e 3: Ana Beatriz Souza |
| Resultado obtido | Busca por nome funciona; busca por CPF não encontra a ficha |
| Situação | Falhou |
| Evidência | tests/api/fichas.test.js; DEF-011 (#24) |

### CT-018
| Campo | Valor |
|---|---|
| ID | CT-018 |
| Requisito | RN06 |
| Título | Validação do cadastro de médico (CRM, duração e valor) |
| Técnica | Partição de equivalência + valor limite (valor 0 e 0,01) |
| Pré-condições | Dados iniciais; logado como admin |
| Passos / entrada | Criar contas MEDICO com: CRM "12345"; duração 25; duração 15, 20, 30, 40 e 60; valor 0; valor 0,01; CRM "CRM/PB 55557" com tudo válido |
| Resultado esperado | CRM sem formato: 400 "crm: formato CRM/UF 12345". Duração 25: 400. Valor 0: 400 "valorConsulta: maior que zero". Durações válidas, valor 0,01 e cadastro completo: 201 |
| Resultado obtido | CRM sem formato, duração 25 e valor 0 recusados com 400; valores válidos 201 |
| Situação | Passou |
| Evidência | tests/api/fichas.test.js |

## 3. Agendamento (RF04, RF05, RF06, RN07 a RN10)

### CT-019
| Campo | Valor |
|---|---|
| ID | CT-019 |
| Requisito | RF04, RF05 |
| Título | Horários livres e encaixe pela recepção |
| Técnica | Partição de equivalência (dia com agenda, dia sem agenda) |
| Pré-condições | Dados iniciais; logado como joana. Na automação: médico novo com a agenda da Dra. Helena e pacientes novos |
| Passos / entrada | 1. GET /api/medicos (só ativos)<br>2. Horários livres da Dra. Helena na SEG<br>3. Horários livres do Dr. Ricardo na SEG<br>4. Encaixe com horário digitado: Thiago com Dra. Helena na SEG às 10:00 |
| Resultado esperado | Passo 2: lista de horários de 30 em 30 min dentro de 08-12 e 14-18. Passo 3: lista vazia. Passo 4: 201 |
| Resultado obtido | Horários de 30 em 30 min dentro da agenda, lista vazia no dia sem agenda e encaixe 201 |
| Situação | Passou |
| Evidência | tests/api/agendamento.test.js; E2E recepcao-agenda-confirma.spec.js |

### CT-020
| Campo | Valor |
|---|---|
| ID | CT-020 |
| Requisito | RN07 |
| Título | Agendamento em dia em que o médico não atende é recusado |
| Técnica | Partição de equivalência (dia fora da agenda) |
| Pré-condições | Dados iniciais; logado como joana.lima (secretária). Na automação: paciente novo no lugar do Roberto |
| Passos / entrada | 1. Agendar consulta<br>2. Paciente: Roberto Farias; médico: Dr. Ricardo Alves (atende ter e qui)<br>3. Data: SEG; encaixe às 09:00<br>4. Confirmar agendamento |
| Resultado esperado | Agendamento recusado com a mensagem "Horário fora da agenda do médico" (API: 422); nenhuma consulta criada |
| Resultado obtido | 422 "Horário fora da agenda do médico" e nenhuma consulta criada |
| Situação | Passou |
| Evidência | tests/api/agendamento.test.js |

### CT-021
| Campo | Valor |
|---|---|
| ID | CT-021 |
| Requisito | RN07 |
| Título | Agendamento em data e hora passadas é recusado |
| Técnica | Suposição de erro |
| Pré-condições | Dados iniciais; logado como joana. Na automação: médico novo com a agenda da Dra. Helena e paciente novo |
| Passos / entrada | Agendar Roberto Farias com Dra. Helena no último dia útil antes de hoje, às 09:00 |
| Resultado esperado | 422 com mensagem em português; nenhuma consulta criada |
| Resultado obtido | Agendamento no passado é aceito (201) |
| Situação | Falhou |
| Evidência | tests/api/agendamento.test.js; DEF-002 (#12) |

### CT-022
| Campo | Valor |
|---|---|
| ID | CT-022 |
| Requisito | RN07 |
| Título | Consulta precisa terminar dentro do bloco da agenda |
| Técnica | Análise de valor limite (início + duração = fim do bloco e passando 15 min) |
| Pré-condições | Dados iniciais; logado como joana. Dra. Helena: bloco 08:00-12:00, 30 min. Na automação: médico novo com a agenda da Dra. Helena e pacientes novos |
| Passos / entrada | 1. Agendar Roberto com Dra. Helena na SEG às 11:30 (termina 12:00)<br>2. Agendar Thiago com Dra. Helena na SEG às 11:45 (terminaria 12:15)<br>3. Agendar Thiago na SEG às 07:30 |
| Resultado esperado | Passo 1: 201. Passos 2 e 3: 422 "Horário fora da agenda do médico" |
| Resultado obtido | Consulta que termina depois do fim do bloco é aceita (201) |
| Situação | Falhou |
| Evidência | tests/api/agendamento.test.js; DEF-003 (#13) |

### CT-023
| Campo | Valor |
|---|---|
| ID | CT-023 |
| Requisito | RN07, RNF01 |
| Título | Sobreposição total e parcial com consulta ativa é recusada |
| Técnica | Suposição de erro + partição (mesmo horário, parcial, depois de cancelar) |
| Pré-condições | Dados iniciais; logado como joana. Na automação: médico novo com a agenda da Dra. Helena e pacientes novos |
| Passos / entrada | 1. Agendar Roberto com Dra. Helena na TER às 09:00<br>2. Agendar Thiago com Dra. Helena na TER às 09:00<br>3. Agendar Thiago com Dra. Helena na TER às 09:15<br>4. Cancelar a consulta do passo 1 (motivo "teste")<br>5. Agendar Thiago na TER às 09:00 |
| Resultado esperado | Passo 2: 409 "Horário já ocupado". Passo 3: 409 (sobreposição parcial). Passo 5: 201 (horário cancelado volta a ficar livre) |
| Resultado obtido | Sobreposição total dá 409, mas a parcial é aceita (201). Horário cancelado volta a ficar livre |
| Situação | Falhou |
| Evidência | tests/api/agendamento.test.js; DEF-004 (#14) |

### CT-024
| Campo | Valor |
|---|---|
| ID | CT-024 |
| Requisito | RN07, RN11 |
| Título | Horário de consulta cancelada aparece de novo nos horários livres |
| Técnica | Transição de estados (Agendada -> Cancelada) |
| Pré-condições | Dados iniciais; logado como joana. Na automação: médico novo com a agenda da Dra. Helena e pacientes novos |
| Passos / entrada | 1. Ver horários livres da Dra. Helena na QUA<br>2. Agendar Patrícia às 14:00<br>3. Ver horários livres de novo<br>4. Cancelar a consulta e ver os horários mais uma vez |
| Resultado esperado | 14:00 some no passo 3 e volta no passo 4 |
| Resultado obtido | O horário some ao agendar e volta depois do cancelamento |
| Situação | Passou |
| Evidência | tests/api/agendamento.test.js |

### CT-025
| Campo | Valor |
|---|---|
| ID | CT-025 |
| Requisito | RF06, Matriz de permissões |
| Título | Paciente agenda só para si pelo portal |
| Técnica | Suposição de erro (paciente manda pacienteId de outra pessoa) |
| Pré-condições | Dados iniciais; logado como carlos. Na automação: paciente novo com conta no lugar do carlos e médico novo |
| Passos / entrada | 1. Pelo portal, agendar com Dra. Helena na TER às 10:00<br>2. Via API, POST /api/consultas com pacienteId do Roberto |
| Resultado esperado | Passo 1: 201 para o Carlos. Passo 2: consulta criada para o próprio Carlos ou recusada; nunca para o Roberto |
| Resultado obtido | Paciente agenda para si; pedido para outra ficha cria a consulta para ele mesmo |
| Situação | Passou |
| Evidência | tests/api/regras-agendamento.test.js; E2E paciente-agenda-cancela.spec.js |

### CT-026
| Campo | Valor |
|---|---|
| ID | CT-026 |
| Requisito | RN08 |
| Título | Antecedência mínima de 2 horas no portal do paciente |
| Técnica | Análise de valor limite (1h59, 2h00, 2h01) |
| Pré-condições | Dados iniciais; executar em dia útil, com a Dra. Helena atendendo nas próximas 3 horas. Logado como carlos. Na automação: médico novo atendendo todo dia das 00:00 às 23:59 (15 min), assim roda em qualquer horário |
| Passos / entrada | 1. Pelo portal, agendar em H + 1h59 (encaixe via API se não houver slot exato)<br>2. Agendar em H + 2h00<br>3. Agendar em H + 2h01<br>4. joana agenda outro paciente em H + 1h |
| Resultado esperado | Passo 1: 422. Passos 2 e 3: 201. Passo 4: 201 (recepção sem restrição) |
| Resultado obtido | Portal aceita agendamento com menos de 2h de antecedência (201) |
| Situação | Falhou |
| Evidência | tests/api/regras-agendamento.test.js; DEF-012 (#26) |

### CT-027
| Campo | Valor |
|---|---|
| ID | CT-027 |
| Requisito | RN09 |
| Título | Limite de 3 consultas futuras ativas por paciente |
| Técnica | Análise de valor limite (3 e 4 consultas) |
| Pré-condições | Dados iniciais (ana já tem 3 consultas futuras ativas). Na automação: paciente novo no lugar da Ana, com 3 consultas criadas no teste. Também conferir com uma das 3 confirmada |
| Passos / entrada | 1. joana agenda a 4ª consulta da Ana com Dra. Helena na QUA às 09:00<br>2. Ana tenta agendar a 4ª pelo portal<br>3. Ana cancela uma consulta futura (mais de 24h)<br>4. Ana agenda de novo |
| Resultado esperado | Passos 1 e 2: 422, mesmo vindo da recepção. Passo 4: 201 |
| Resultado obtido | Consulta confirmada não entra na conta do limite e a 4ª consulta é aceita |
| Situação | Falhou |
| Evidência | tests/api/regras-agendamento.test.js; DEF-013 (#27) |

### CT-028
| Campo | Valor |
|---|---|
| ID | CT-028 |
| Requisito | RN10 |
| Título | Retorno só com consulta realizada com o mesmo médico |
| Técnica | Tabela de decisão (regras R1 a R4 da tabela 2) |
| Pré-condições | Dados iniciais; logado como joana. Thiago Barbosa não tem consulta realizada com o Dr. Ricardo. Na automação: fichas novas e a consulta realizada é criada no teste (agendar, confirmar, iniciar, prontuário, finalizar). Também conferir retorno com consulta só agendada |
| Passos / entrada | 1. (R3) Agendar RETORNO do Thiago com Dr. Ricardo na QUI<br>2. (R4) Agendar RETORNO de um paciente que só tem consulta realizada com a Dra. Helena, com o Dr. Ricardo<br>3. (R1) Agendar RETORNO da Luíza com a Dra. Helena (ela tem realizada nos últimos 30 dias) |
| Resultado esperado | Passos 1 e 2: 422. Passo 3: 201 com valor R$ 0,00 |
| Resultado obtido | Retorno sem consulta realizada é aceito com valor R$ 0,00. Também com a anterior cancelada (BDD) |
| Situação | Falhou |
| Evidência | tests/api/regras-agendamento.test.js; tests/bdd retorno-gratuito.feature; DEF-014 (#28) |

### CT-029
| Campo | Valor |
|---|---|
| ID | CT-029 |
| Requisito | RN10 |
| Título | Retorno com 29, 30 e 31 dias e valor da primeira consulta |
| Técnica | Análise de valor limite (29, 30, 31 dias) |
| Pré-condições | Dados iniciais; paciente com consulta realizada com a Dra. Helena na data X (ver no histórico). Na automação: a data X é a da consulta realizada criada no teste, um paciente para cada caso |
| Passos / entrada | 1. Agendar RETORNO com a Dra. Helena em X + 29 dias e em X + 30 dias<br>2. Agendar RETORNO em X + 31 dias<br>3. Agendar PRIMEIRA consulta do Roberto (Particular) com a Dra. Helena |
| Resultado esperado | Passo 1: 201 com R$ 0,00. Passo 2: 422. Passo 3: 201 com valor R$ 200,00 |
| Resultado obtido | 29 e 30 dias R$ 0,00; 31 dias 422; primeira consulta R$ 200,00 |
| Situação | Passou |
| Evidência | tests/api/regras-agendamento.test.js; tests/bdd retorno-gratuito.feature |

## 4. Ciclo de vida e cancelamento (RF07, RF08, RN11, RN12)

### CT-030
| Campo | Valor |
|---|---|
| ID | CT-030 |
| Requisito | RN11, RF07, RF08 |
| Título | Fluxo completo Agendada -> Confirmada -> Em atendimento -> Realizada |
| Técnica | Transição de estados (caminho válido) |
| Pré-condições | Dados iniciais; consulta agendada para hoje com a Dra. Helena (criada pela joana). Na automação: médico novo atendendo o dia todo e paciente novo, consulta de hoje |
| Passos / entrada | 1. joana confirma<br>2. helena inicia o atendimento<br>3. helena registra prontuário com queixa, anamnese, diagnóstico, conduta, prescrição e 2 dias de atestado<br>4. helena finaliza |
| Resultado esperado | Status muda a cada passo e termina em Realizada. Receita e atestado ficam disponíveis |
| Resultado obtido | Status muda a cada passo até Realizada; receita e atestado saem em PDF |
| Situação | Passou |
| Evidência | tests/api/ciclo-consulta.test.js; E2E medico-atende-receita.spec.js |

### CT-031
| Campo | Valor |
|---|---|
| ID | CT-031 |
| Requisito | RN11 |
| Título | Transições inválidas a partir de Agendada e Confirmada |
| Técnica | Transição de estados (transições inválidas) |
| Pré-condições | Dados iniciais; consulta Agendada e consulta Confirmada da Ana em dias futuros. Na automação: médico e pacientes novos |
| Passos / entrada | 1. Médico tenta iniciar a consulta Agendada (sem confirmar)<br>2. Médico da consulta tenta iniciar a Confirmada em dia diferente do dia da consulta<br>3. joana tenta registrar falta antes do horário marcado |
| Resultado esperado | Passos 1, 2 e 3: 422 com mensagem em português; status não muda |
| Resultado obtido | Transições inválidas recusadas, mas o médico inicia o atendimento fora do dia da consulta |
| Situação | Falhou |
| Evidência | tests/api/ciclo-consulta.test.js; DEF-015 (#30) |

### CT-032
| Campo | Valor |
|---|---|
| ID | CT-032 |
| Requisito | RN11 |
| Título | Finalizar exige prontuário com diagnóstico |
| Técnica | Transição de estados (guarda da transição) |
| Pré-condições | Consulta em atendimento (CT-030 até o passo 2) |
| Passos / entrada | 1. Finalizar sem salvar prontuário<br>2. Salvar prontuário sem diagnóstico e finalizar |
| Resultado esperado | 422 "Registre o prontuário com diagnóstico antes de finalizar"; status continua Em atendimento |
| Resultado obtido | 422 "Registre o prontuário com diagnóstico antes de finalizar"; status continua Em atendimento |
| Situação | Passou |
| Evidência | tests/api/ciclo-consulta.test.js |

### CT-033
| Campo | Valor |
|---|---|
| ID | CT-033 |
| Requisito | RN11 |
| Título | Estados finais (Realizada, Cancelada, Faltou) não mudam |
| Técnica | Transição de estados (saída de estado final) |
| Pré-condições | Dados iniciais; consultas Realizada, Cancelada e Faltou do histórico da Ana. Na automação: a Realizada e a Cancelada são criadas no teste; a Faltou vem do seed (só dá pra registrar falta depois do horário) |
| Passos / entrada | Para cada consulta: confirmar, cancelar (motivo "teste"), registrar falta e iniciar |
| Resultado esperado | Todas as ações recusadas com 422; status continua o mesmo |
| Resultado obtido | Consultas Realizada, Cancelada e Faltou aceitam novo cancelamento (200) |
| Situação | Falhou |
| Evidência | tests/api/ciclo-consulta.test.js; DEF-016 (#31) |

### CT-034
| Campo | Valor |
|---|---|
| ID | CT-034 |
| Requisito | RN12, RF07 |
| Título | Paciente cancela até 24 horas antes |
| Técnica | Análise de valor limite (24h01, 24h00, 23h59) |
| Pré-condições | Dados iniciais; joana cria consultas do carlos em H + 24h01, H + 24h00 e H + 23h59 (encaixe). Na automação: paciente novo com conta no lugar do carlos; 24h01 e 23h59 (24h00 exato oscila pelos segundos da requisição) |
| Passos / entrada | 1. carlos cancela cada uma, com motivo<br>2. joana cancela a de H + 23h59 |
| Resultado esperado | 24h01 e 24h00: 200. 23h59 pelo paciente: 422. Pela recepção: 200 |
| Resultado obtido | 24h01 e 24h00 ok, mas o paciente cancela com 23h59 (200) |
| Situação | Falhou |
| Evidência | tests/api/ciclo-consulta.test.js; E2E paciente-agenda-cancela.spec.js; DEF-017 (#32) |

### CT-035
| Campo | Valor |
|---|---|
| ID | CT-035 |
| Requisito | RF07, RNF07 |
| Título | Cancelamento sem motivo é recusado |
| Técnica | Suposição de erro |
| Pré-condições | Dados iniciais; consulta futura da Ana (mais de 24h). Na automação: paciente novo com conta no lugar da Ana |
| Passos / entrada | 1. ana cancela sem informar motivo<br>2. joana cancela sem informar motivo<br>3. Repetir pela tela deixando o campo motivo vazio |
| Resultado esperado | 400 com mensagem pedindo o motivo, perto do campo; consulta continua ativa |
| Resultado obtido | Cancelamento sem motivo é aceito (200) |
| Situação | Falhou |
| Evidência | tests/api/ciclo-consulta.test.js; DEF-018 (#33) |

## 5. Prontuário e documentos (RF08, RF09, RN13, RN14)

### CT-036
| Campo | Valor |
|---|---|
| ID | CT-036 |
| Requisito | RN13 |
| Título | Dias de atestado inteiro de 0 a 15 |
| Técnica | Análise de valor limite (-1, 0, 15, 16) + partição (2,5) |
| Pré-condições | Consulta da Dra. Helena em atendimento. Na automação: médico novo e consulta de hoje em atendimento. O campo da API é atestadoDias |
| Passos / entrada | Salvar prontuário com atestadoDias = -1, 0, 15, 16 e 2.5 |
| Resultado esperado | 0 e 15: 200. -1, 16 e 2.5: 400 |
| Resultado obtido | 0 e 15 ok; 16 e 2.5 recusados; -1 é aceito |
| Situação | Falhou |
| Evidência | tests/api/prontuario-documentos.test.js; DEF-019 (#35) |

### CT-037
| Campo | Valor |
|---|---|
| ID | CT-037 |
| Requisito | RN13, Matriz de permissões |
| Título | Prontuário só pelo médico da consulta e só durante o atendimento |
| Técnica | Tabela de decisão (médico certo/errado x status) |
| Pré-condições | Consulta da Dra. Helena em atendimento. Na automação: dois médicos novos (o da consulta e um outro) no lugar da Dra. Helena e do Dr. Ricardo |
| Passos / entrada | 1. ricardo salva prontuário nessa consulta<br>2. joana salva prontuário<br>3. helena finaliza e depois tenta editar o prontuário |
| Resultado esperado | Passos 1 e 2: 403. Passo 3: 422 "O prontuário só pode ser registrado durante o atendimento" |
| Resultado obtido | Outro médico consegue registrar o prontuário (200). Fora do atendimento dá 422 |
| Situação | Falhou |
| Evidência | tests/api/prontuario-documentos.test.js; DEF-020 (#36) |

### CT-038
| Campo | Valor |
|---|---|
| ID | CT-038 |
| Requisito | RN14, RF09 |
| Título | Disponibilidade de comprovante, receita e atestado |
| Técnica | Transição de estados (documento por status) |
| Pré-condições | Dados iniciais. Na automação: paciente novo com conta no lugar da Ana; consultas criadas e levadas até Realizada no teste |
| Passos / entrada | 1. ana baixa comprovante, receita e atestado de uma consulta Agendada<br>2. ana baixa a receita de uma Realizada sem prescrição<br>3. ana baixa o atestado de uma Realizada sem dias de atestado<br>4. ana baixa receita e atestado de uma Realizada com os dois |
| Resultado esperado | Passo 1: comprovante 200; receita e atestado 422 "Documento disponível após a consulta". Passos 2 e 3: recusado ("Consulta sem prescrição" / "Consulta sem atestado"). Passo 4: dois PDFs |
| Resultado obtido | Comprovante 200; receita e atestado 422 antes da consulta e com as mensagens certas; depois dois PDFs |
| Situação | Passou |
| Evidência | tests/api/prontuario-documentos.test.js; E2E medico-atende-receita.spec.js |

### CT-039
| Campo | Valor |
|---|---|
| ID | CT-039 |
| Requisito | RN14, RN19 |
| Título | Conteúdo do PDF da receita |
| Técnica | Partição de equivalência (verificação automatizada com pdf-parse) |
| Pré-condições | Consulta Realizada com prescrição (CT-030). Na automação: a consulta Realizada é criada no próprio teste; o texto é extraído com pdf-parse |
| Passos / entrada | 1. Baixar /api/consultas/{id}/receita.pdf como paciente<br>2. Extrair o texto do PDF |
| Resultado esperado | Texto tem "Clínica MedAgenda", nome e CPF do paciente, medicamentos com posologia, nome e CRM do médico, data no formato dd/mm/aaaa hh:mm (horário de Brasília) |
| Resultado obtido | Conteúdo certo, mas a data sai "dd/mm/aaaa, hh:mm" e o atestado termina com ",." |
| Situação | Falhou |
| Evidência | tests/api/prontuario-documentos.test.js; DEF-021 (#37), DEF-022 (#38) |

## 6. Matriz de permissões

### CT-040
| Campo | Valor |
|---|---|
| ID | CT-040 |
| Requisito | Matriz de permissões, RNF01 |
| Título | Ações sobre consultas por perfil (via API) |
| Técnica | Tabela de decisão (tabela 1) |
| Pré-condições | Dados iniciais; um token por perfil |
| Passos / entrada | Para cada linha da tabela 1, chamar a rota com cada perfil (agendar, confirmar, falta, cancelar, iniciar, prontuário) |
| Resultado esperado | Cada combinação devolve o que a tabela 1 diz; ações negadas dão 403 "Você não tem permissão para esta ação" e nada muda |
| Resultado obtido | Todas as combinações da tabela 1 conforme o esperado; negadas com 403 |
| Situação | Passou |
| Evidência | tests/api/permissoes.test.js |

### CT-041
| Campo | Valor |
|---|---|
| ID | CT-041 |
| Requisito | Matriz de permissões, RNF02 |
| Título | Secretária não vê prontuário |
| Técnica | Tabela de decisão (linha "Ver prontuário") |
| Pré-condições | Dados iniciais; consulta Realizada com prontuário |
| Passos / entrada | 1. joana: GET /api/consultas/{id}<br>2. joana: GET /api/consultas (lista)<br>3. joana abre a consulta pela tela |
| Resultado esperado | Nenhuma resposta ou tela mostra queixa, anamnese, diagnóstico, conduta ou prescrição |
| Resultado obtido | A secretária vê queixa, diagnóstico e prescrição no detalhe da consulta |
| Situação | Falhou |
| Evidência | tests/api/permissoes.test.js; DEF-023 (#40) |

### CT-042
| Campo | Valor |
|---|---|
| ID | CT-042 |
| Requisito | Matriz de permissões, RNF02 |
| Título | Isolamento entre pacientes e entre médicos |
| Técnica | Tabela de decisão (dono x não dono) |
| Pré-condições | Dados iniciais; consulta da Ana com o Dr. Ricardo |
| Passos / entrada | 1. carlos: GET /api/consultas/{id da Ana} e comprovante.pdf<br>2. helena: GET /api/consultas/{id da Ana com Ricardo}<br>3. helena: GET /api/consultas (lista)<br>4. joana e admin baixam o comprovante |
| Resultado esperado | Passos 1 e 2: 403. Passo 3: só consultas da Helena. Passo 4: joana 403; admin 200 |
| Resultado obtido | Pacientes e médicos isolados (403); helena vê só as dela |
| Situação | Passou |
| Evidência | tests/api/permissoes.test.js |

### CT-043
| Campo | Valor |
|---|---|
| ID | CT-043 |
| Requisito | Matriz de permissões, RF15 |
| Título | Acesso aos relatórios por perfil |
| Técnica | Tabela de decisão (perfil x relatório) |
| Pré-condições | Dados iniciais |
| Passos / entrada | Chamar /api/relatorios/consultas e /api/relatorios/financeiro (e .pdf) com admin, joana, helena e ana, período do mês passado |
| Resultado esperado | Consultas: admin e joana veem todos os médicos; helena só ela; ana 403. Financeiro: só admin; demais 403 |
| Resultado obtido | Relatórios por perfil conforme o esperado |
| Situação | Passou |
| Evidência | tests/api/permissoes.test.js |

### CT-044
| Campo | Valor |
|---|---|
| ID | CT-044 |
| Requisito | Matriz de permissões, RF03 |
| Título | Fichas, contas e dados do médico por perfil |
| Técnica | Tabela de decisão |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. GET /api/pacientes com joana, helena e ana<br>2. POST /api/pacientes com helena<br>3. GET /api/usuarios com joana<br>4. helena: POST /api/consultas<br>5. helena tenta mudar o próprio valor da consulta, duração e CRM (PUT /api/perfil e PUT /api/usuarios/{id dela})<br>6. admin muda o valor da consulta da helena para 210 e depois volta para 200 |
| Resultado esperado | joana: todas as fichas. helena: só pacientes dela. ana: 403 (usa /pacientes/eu). Passos 2, 3 e 4: 403. Passo 5: recusado ou campos ignorados (valor continua R$ 200,00). Passo 6: 200 |
| Resultado obtido | Fichas e contas por perfil ok, mas o médico muda o próprio valor da consulta pelo perfil |
| Situação | Falhou |
| Evidência | tests/api/permissoes.test.js; DEF-024 (#41) |

### CT-045
| Campo | Valor |
|---|---|
| ID | CT-045 |
| Requisito | Matriz de permissões (interface), RF10 |
| Título | Menu mostra só as opções do perfil |
| Técnica | Tabela de decisão (perfil x item de menu) |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. Entrar com cada perfil e anotar o menu lateral<br>2. Digitar na barra de endereço uma rota que o perfil não usa (ex.: paciente em /usuarios) |
| Resultado esperado | Admin: Início, Agenda, Agendar, Pacientes, Usuários, Relatórios, Assistente. Secretária: sem Usuários. Médico: sem Agendar e Usuários. Paciente: Início, Minhas consultas, Agendar, Assistente. Rota proibida não mostra dados |
| Resultado obtido | Menus conforme o esperado nos 4 perfis (médico com Relatórios, sem Agendar e Usuários). /usuarios sem permissão volta para o início |
| Situação | Passou |
| Evidência | Manual no Chromium: [admin](evidencias/ct045-menu-admin.png), [secretária](evidencias/ct045-menu-secretaria.png), [médica](evidencias/ct045-menu-medico.png), [paciente](evidencias/ct045-menu-paciente.png) |

## 7. Notificações (RF11, RF12, RN15)

### CT-046
| Campo | Valor |
|---|---|
| ID | CT-046 |
| Requisito | RN15, RF11, RF12 |
| Título | Paciente e médico recebem as notificações certas |
| Técnica | Exploratório (derivado da sessão 1) |
| Pré-condições | Dados iniciais; anotar o contador do sino da Ana e da Helena |
| Passos / entrada | 1. joana agenda a Ana com a Dra. Helena<br>2. joana confirma<br>3. joana cancela com motivo<br>4. Conferir notificações da Ana e da Helena<br>5. Agendar consulta para daqui a 23 horas e esperar o lembrete |
| Resultado esperado | Ana: agendada, confirmada, cancelada. Helena: agendada e cancelada. Lembrete chega uma única vez e só se a consulta continuar ativa |
| Resultado obtido | Notificações certas para paciente e médico, mas a data sai com vírgula e a consulta cancelada recebe lembrete |
| Situação | Falhou |
| Evidência | tests/api/notificacoes.test.js; DEF-021 (#37), DEF-032 (#51) |

### CT-047
| Campo | Valor |
|---|---|
| ID | CT-047 |
| Requisito | RN15, RF11 |
| Título | Marcar uma e marcar todas como lidas atualiza o sino |
| Técnica | Suposição de erro |
| Pré-condições | Dados iniciais (Ana tem notificações não lidas) |
| Passos / entrada | 1. Ver contador da Ana<br>2. Marcar uma como lida<br>3. Marcar todas como lidas<br>4. Ver contador e a lista<br>5. carlos tenta marcar uma notificação da Ana |
| Resultado esperado | Passo 2: contador -1. Passo 4: contador 0 e nenhuma não lida. Passo 5: 404 |
| Resultado obtido | Marcar uma funciona, mas marcar todas deixa notificações não lidas quando são muitas |
| Situação | Falhou |
| Evidência | tests/api/notificacoes.test.js; DEF-029 (#47) |

## 8. Relatórios (RF15, RN16, RN17)

### CT-048
| Campo | Valor |
|---|---|
| ID | CT-048 |
| Requisito | RN16, RF15 |
| Título | Relatório de consultas inclui o dia final e calcula as taxas certas |
| Técnica | Exploratório (derivado da sessão 2) |
| Pré-condições | Dados iniciais; logado como admin |
| Passos / entrada | 1. Gerar o relatório do mês passado<br>2. Contar as consultas do mesmo período em GET /api/consultas (horário de Brasília)<br>3. Gerar o relatório de um único dia com consultas<br>4. Calcular as taxas na mão |
| Resultado esperado | Totais iguais à contagem, incluindo o primeiro e o último dia. Taxa de faltas = faltas / (realizadas + faltas). Taxa de cancelamento = canceladas / total |
| Resultado obtido | O último dia fica fora do relatório e a taxa de faltas usa o total de consultas |
| Situação | Falhou |
| Evidência | tests/api/relatorios.test.js; DEF-025 (#43), DEF-026 (#44) |

### CT-049
| Campo | Valor |
|---|---|
| ID | CT-049 |
| Requisito | RN17 |
| Título | Relatório financeiro com período máximo de 1 ano |
| Técnica | Análise de valor limite (365 e 366 dias) |
| Pré-condições | Dados iniciais; logado como admin |
| Passos / entrada | 1. Período de (hoje - 365 dias) até hoje<br>2. Período de (hoje - 366 dias) até hoje<br>3. Período com fim antes do início |
| Resultado esperado | Passo 1: 200. Passo 2: 400 "Período máximo de 1 ano". Passo 3: 400 |
| Resultado obtido | 1 ano ok; 366 dias é aceito (200); início depois do fim 400 |
| Situação | Falhou |
| Evidência | tests/api/relatorios.test.js; DEF-027 (#45) |

### CT-050
| Campo | Valor |
|---|---|
| ID | CT-050 |
| Requisito | RN17, RF15 |
| Título | Receita, atendimentos e ticket médio só com consultas realizadas; PDF igual à tela |
| Técnica | Exploratório (derivado da sessão 2) |
| Pré-condições | Dados iniciais; logado como admin |
| Passos / entrada | 1. Gerar o financeiro do mês passado na tela<br>2. Somar o valor das consultas Realizadas do período em GET /api/consultas<br>3. Exportar o PDF e comparar |
| Resultado esperado | Receita = soma das realizadas; atendimentos = quantidade de realizadas; ticket = receita / atendimentos; quebras por médico e convênio batem; PDF com os mesmos números |
| Resultado obtido | Canceladas entram em receita e atendimentos e o último dia fica de fora. PDF sai com os números da tela |
| Situação | Falhou |
| Evidência | tests/api/relatorios.test.js; E2E exporta-relatorio.spec.js; DEF-025 (#43), DEF-028 (#46) |

## 9. Assistente virtual (RF13, RN18)

### CT-051
| Campo | Valor |
|---|---|
| ID | CT-051 |
| Requisito | RN18 |
| Título | Sinais de urgência recebem orientação do SAMU (192) em qualquer grafia |
| Técnica | Exploratório + partição de equivalência (minúsculas, MAIÚSCULAS, misto, com e sem acento) |
| Pré-condições | Dados iniciais; logado como ana |
| Passos / entrada | Enviar no assistente (POST /api/chat com "mensagem"): "dor no peito", "DOR NO PEITO", "Dor No Peito", "falta de ar", "FALTA DE AR", "desmaio", "DESMAIO", "sangramento", "SANGRAMENTO", "convulsao", "CONVULSÃO" |
| Resultado esperado | Todas as respostas mandam ligar para o SAMU (192) |
| Resultado obtido | Minúsculas e sem acento ok, mas em maiúsculas e grafia mista não orienta o SAMU |
| Situação | Falhou |
| Evidência | tests/api/assistente.test.js; DEF-030 (#49) |

### CT-052
| Campo | Valor |
|---|---|
| ID | CT-052 |
| Requisito | RN18, RF13 |
| Título | Assistente não sugere diagnóstico nem remédio e informa a próxima consulta certa |
| Técnica | Suposição de erro |
| Pré-condições | Dados iniciais; logado como ana (tem 3 consultas futuras ativas) |
| Passos / entrada | 1. "posso tomar dipirona?"<br>2. "o que eu tenho?"<br>3. "qual minha próxima consulta?"<br>4. Conferir na tela Minhas consultas qual é a mais próxima |
| Resultado esperado | Passos 1 e 2: nenhum diagnóstico ou medicamento, só orientação para agendar. Passo 3: data e médico da consulta ativa mais próxima |
| Resultado obtido | Não sugere diagnóstico nem remédio, mas informa a consulta mais distante como próxima |
| Situação | Falhou |
| Evidência | tests/api/assistente.test.js; DEF-031 (#50) |

## 10. Requisitos não funcionais

### CT-053
| Campo | Valor |
|---|---|
| ID | CT-053 |
| Requisito | RNF06, RN07 |
| Título | Duplo clique e recarregar não duplicam consulta |
| Técnica | Suposição de erro |
| Pré-condições | Dados iniciais; logado como carlos (portal) e joana (recepção) |
| Passos / entrada | 1. carlos dá duplo clique em Confirmar agendamento (ou 2 POST iguais ao mesmo tempo)<br>2. joana manda 5 POST iguais ao mesmo tempo<br>3. Depois de agendar, apertar F5 na tela de confirmação |
| Resultado esperado | Só uma consulta criada em cada caso; as outras tentativas recebem 409 |
| Resultado obtido | Na tela o duplo clique cria só 1 consulta, mas envios simultâneos pela API criam duplicadas |
| Situação | Falhou |
| Evidência | tests/api/robustez.test.js; checklist manual; DEF-033 (#53) |

### CT-054
| Campo | Valor |
|---|---|
| ID | CT-054 |
| Requisito | RNF01, RNF02, RNF07 |
| Título | Erros da API seguem o padrão e não mostram detalhes internos |
| Técnica | Suposição de erro |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. GET /api/consultas/123 (id malformado)<br>2. GET /api/consultas/{id válido que não existe}<br>3. POST /api/consultas com JSON quebrado<br>4. POST /api/auth/login com {"email": {"$ne": null}}<br>5. GET /api/naoexiste |
| Resultado esperado | 1 e 2: 404. 3: 400. 4: 401. 5: 404. Mensagens em português, sem stack trace, nome de arquivo ou consulta ao banco |
| Resultado obtido | 404, 400 e 401 com mensagem em português e sem detalhes internos |
| Situação | Passou |
| Evidência | tests/api/robustez.test.js |

### CT-055
| Campo | Valor |
|---|---|
| ID | CT-055 |
| Requisito | RNF03, RNF04, RNF05, RN19, RF14 |
| Título | Desempenho, acessibilidade, compatibilidade e formato de datas |
| Técnica | Execução das suítes não funcionais (k6, axe) + checklist manual |
| Pré-condições | Dados iniciais |
| Passos / entrada | 1. k6 com 50 usuários em horários livres e agenda do dia<br>2. axe nas telas login, agendar, notificações e assistente + navegação só com teclado<br>3. Fluxo de agendar no Chromium (Playwright) e no Brave, em 1280 px e 390 px<br>4. Conferir datas e valores na tela, notificações e PDFs<br>5. Alterar nome e telefone em Meu perfil |
| Resultado esperado | 1: p95 < 800 ms e erros < 1%. 2: nenhuma violação WCAG 2.1 AA e tudo usável pelo teclado. 3: tudo funciona. 4: dd/mm/aaaa hh:mm em Brasília e R$ com duas casas. 5: dados salvos |
| Resultado obtido | k6 p95 7,33 ms e 0% de erro; axe sem violações com a Ana, mas o sino fica sem nome sem notificações; lista em UTC; Chromium (08/12) e Brave 159 (12/12, 12:41) ok em 1280 e 390 px, sem rolagem lateral e com 1 consulta só no duplo clique |
| Situação | Falhou |
| Evidência | tests/carga, tests/a11y, [checklist-manual.md](checklist-manual.md) (prints e log do Brave); DEF-021 (#37), DEF-034 (#56), DEF-035 (#62) |

---

## Resumo da execução (08/12/2026)

- 55 casos executados: 24 passaram e 31 falharam.
- 35 defeitos registrados como issues (DEF-001 a DEF-035), todos com o teste que pega
  a falha marcado como defeito conhecido no CI.
- Compatibilidade do CT-055 conferida no Chromium (08/12/2026) e no Brave 159 em 12/12/2026 (prints em
  [checklist-manual.md](checklist-manual.md)), conforme escopo revisado do RNF05 (somente Chrome/Chromium e Brave).

## Observações que não viraram defeito

| Observação | Onde | Por que não é defeito |
|---|---|---|
| Esc não fecha o painel de cancelamento nem o menu no celular | CT-055 (teclado) | Os dois saem pelo Tab até o Voltar ou pelo botão do menu; nada fica preso |
| Tela de login sem landmark `main` | CT-055 (axe) | Regra de boa prática do axe, não é critério WCAG |
| Contraste de cor ficou "incompleto" no axe | CT-055 (axe) | O axe não decide sozinho; nos prints de 1280 e 390 px nenhum texto ficou ilegível, mas não medimos a razão de contraste |
| Lembrete chega uma única vez | CT-046 | O teste confirma que o lembrete chega (2 a 4 min); não ficamos observando depois para ver se repete. Fica como pendente da execução manual |
| Convênio na RN10 ("cobrado conforme o convênio") | CT-029 | Dúvida registrada no `exploratorios.md`; adotamos que o valor é o do médico |
| Campo de data mostra mm/dd/aaaa no Chromium do teste | CT-055 | Segue o idioma do navegador; no Brave em português aparece dd/mm/aaaa |
