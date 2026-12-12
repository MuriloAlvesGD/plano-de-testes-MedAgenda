# Relatório Final e Parecer de Validação - MedAgenda

Teste de Software 2026.2 - Unifacisa
Equipe: Murilo dos Santos Alves, Yuri Diego Almeida Silva Dos Santos e Silas Miguel Sarmento Araujo
Sistema testado: MedAgenda 2026.2 (API Express + MongoDB, web React), caixa-preta, no Docker
Execução final: 08/12/2026 (casos de teste), 09/12/2026 (JMeter) e 12/12/2026 (compatibilidade no Brave)
Repositório: https://github.com/MuriloAlvesGD/plano-de-testes-MedAgenda

---

## 1. Introdução e resumo executivo

Testamos o MedAgenda contra os requisitos RF01 a RF15, RN01 a RN19, a matriz de
permissões e RNF01 a RNF07, seguindo o plano de testes. O código do sistema não foi
alterado: tudo o que fizemos está em `tests/` e em `docs/`.

### O que foi feito

- 55 casos de teste projetados e executados, com 3 cenários Gherkin e 2 sessões
  exploratórias.
- Teste de carga e de stress da API no Apache JMeter ([jmeter.md](jmeter.md)).
- 5 suítes automatizadas rodando no GitHub Actions a cada push: API (Jest + Supertest),
  E2E (Playwright), BDD (Cucumber), carga (k6) e acessibilidade (axe).
- Checklist manual de teclado, compatibilidade, datas, perfil e duplo clique.

### Principais números

| Indicador | Valor |
|---|---|
| Casos executados | 55 de 55 (100%) |
| Casos que passaram / falharam / bloqueados | 24 / 31 / 0 |
| Testes automatizados | 248 (229 de API, 7 E2E, 7 cenários BDD, 5 de acessibilidade) + 1 cenário de carga |
| Defeitos registrados como issue | 35 (3 críticos, 10 altos, 18 médios, 4 baixos) |
| Requisitos sem nenhum defeito | 11 de 41 (RF01, RF04, RF05, RF10, RN01, RN02, RN06, RNF01, RNF03, RNF05, RNF07) |
| Desempenho com 50 usuários | p95 de 7,33 ms (limite 800 ms), 0% de erro |

**Parecer: NÃO recomendamos a liberação do MedAgenda para uso na clínica.**

O sistema aguenta a carga e os fluxos principais funcionam, mas ficaram abertos 3 defeitos
críticos que atingem direto o paciente: o prontuário fica visível para a secretária
(DEF-023), outro médico consegue escrever no prontuário de uma consulta que não é dele
(DEF-020) e o assistente não manda ligar para o SAMU quando a urgência é digitada em
maiúsculas (DEF-030). Além deles há 10 defeitos altos em cobrança, relatórios, agenda e
acesso de contas desativadas. Os detalhes e as condições para liberar estão na seção 8.

---

## 2. Plano de testes (versão final)

O plano de testes continua valendo (escopo, riscos, abordagem, critérios, ambiente e
gestão de defeitos). Abaixo está o que mudou na execução e por quê.

| Mudança | Motivo |
|---|---|
| Os testes automatizados criam os próprios dados (ficha, conta ou médico novo) em vez de usar o paciente do seed | Os primeiros testes de permissão davam 409 porque dois testes disputavam o mesmo horário e o limite de 3 consultas. Com dados próprios cada teste fica independente e roda em qualquer dia |
| O BDD da RN10 usa médicos A e B criados no teste, e não a Dra. Helena e o Roberto | A consulta anterior é criada "hoje" e o retorno é marcado N dias depois. Assim os limites de 29, 30 e 31 dias funcionam sem depender de consulta no passado |
| Testes que pegam defeito ficam marcados com `(DEF-xxx)` e rodam num passo separado do CI ("Defeitos conhecidos", que não derruba o pipeline) | O CI fica verde só com a regressão, e mesmo assim o defeito continua sendo executado a cada push. Quando a correção chegar, o teste passa e a marca sai |
| Cada defeito entrou primeiro como teste vermelho no CI, depois virou issue com o link desse run e só então foi marcado | Para a issue ter a evidência do pipeline e ninguém marcar como conhecido um teste que nunca falhou |
| O k6 ganhou um job próprio (`carga`) no CI | O SAI-04 pedia a evidência do k6; com o job ela sai a cada push, como artefato |
| Revisão do escopo de compatibilidade (RNF05): remoção do Firefox, mantendo somente Chrome/Chromium e Brave | O Playwright da suíte roda em Chromium e a conferência manual de 12/12/2026 foi feita no Brave 159, em 1280 px e 390 px, com prints. O Firefox foi retirado do escopo de testes desta entrega |
| O desempenho também foi medido no Apache JMeter, com carga e stress | O k6 do CI responde ao RNF03 com 50 usuários; o JMeter mede também a capacidade, o ponto de ruptura e a recuperação da API |
| O teste do lembrete espera até 6 minutos | O lembrete é mandado por uma rotina periódica da API e chegou entre 2 e 4 minutos nas rodadas |
| Inclusão dos 3 diagramas obrigatórios do sistema (Arquitetura, Casos de Uso/Fluxo e Modelo de Dados) em `docs/diagramas/` (`.excalidraw` e `.png`) | Correção direta ao feedback da Entrega 1, que apontou ausência dos diagramas exigidos nas Instruções |
| Inclusão da seção "Referências e links" com URLs completas e alinhamento do cronograma ao modelo oficial (3 entregas: 19/11, 01/12 e 15/12) | Correção direta aos demais apontamentos da avaliação da Entrega 1 |

### Diagramas do sistema (correção da Entrega 1)

* **Arquitetura do MedAgenda:** ![Arquitetura do MedAgenda](diagramas/diagrama-arquitetura-medagenda.png)
* **Casos de Uso e Fluxos por Perfil (`RF01`–`RF15`):** ![Casos de uso e fluxos](diagramas/diagrama-fluxo-casos-de-uso.png)
* **Modelo de Dados (MongoDB / Mongoose):** ![Modelo de dados](diagramas/diagrama-modelo-dados.png)

---

## 3. Casos de teste e matriz de rastreabilidade

- [casos-de-teste.md](casos-de-teste.md): os 55 casos no mesmo modelo, com resultado obtido,
  situação e evidência preenchidos. Técnicas usadas: partição de equivalência, valor
  limite, tabela de decisão, transição de estados, suposição de erro e casos vindos do
  exploratório.
- [gherkin.md](gherkin.md): RN10 (executável no Cucumber, com Esquema do Cenário), RN18 e RN09.
- [exploratorios.md](exploratorios.md): 2 sessões com charter (assistente virtual; relatórios e PDFs)
  e as dúvidas registradas com a interpretação que adotamos.
- [rastreabilidade.md](rastreabilidade.md): cada RF, RN, RNF e linha da matriz de permissões ligada aos
  casos, com a situação final e os defeitos. Também liga os 12 riscos do plano aos casos e
  aos defeitos achados.
- [checklist-manual.md](checklist-manual.md): execução manual do CT-055, com os prints de
  `evidencias/` (Chromium e Brave).
- [jmeter.md](jmeter.md): carga e stress da API, com os prints de `../jmeter/prints/`.

---

## 4. Automação

| Suíte | Pasta | Ferramentas | O que cobre |
|---|---|---|---|
| API | `tests/api` | Jest 29, Supertest, pdf-parse | RN01 a RN19, matriz de permissões, RNF01, RNF02, RNF06, RNF07 e o conteúdo dos PDFs (13 arquivos, 229 testes) |
| E2E | `tests/e2e` | Playwright (Chromium), Page Objects | Os 5 fluxos obrigatórios: paciente agenda e cancela, recepção agenda e confirma, médico atende e emite receita, admin cria conta, exportação de relatório. Mais 1 teste do horário da lista (DEF-034) |
| BDD | `tests/bdd` | Cucumber.js 11, Gherkin em português | RN10, 7 cenários pelo Esquema do Cenário |
| Carga | `tests/carga` | k6 (imagem Docker) | RNF03: 50 usuários em horários livres e agenda do dia, thresholds p95 < 800 ms e erro < 1% |
| Acessibilidade | `tests/a11y` | Playwright + @axe-core/playwright | RNF04: WCAG 2.1 A e AA nas telas de login, agendar, notificações e assistente |
| Carga e stress | `jmeter/` | Apache JMeter 5.6.3 (fora do CI) | RNF03 com 50 usuários e stress em degraus até 2.000 usuários ([jmeter.md](jmeter.md)) |

![Ambiente e frentes de teste](diagramas/diagrama-ambiente-testes.png)

Figura 2. Ambiente do MedAgenda no Docker Compose e as frentes de teste que atuam em cada
camada.

### Como executar

Com o sistema no ar via `docker compose up --build -d`:

```
cd tests/api && npm ci && npm run test:ci        # regressão
cd tests/api && npm run test:defeitos            # só os defeitos conhecidos
cd tests/e2e && npm ci && npx playwright install chromium && npm run test:ci
cd tests/bdd && npm ci && npm run test:ci
cd tests/a11y && npm ci && npm run test:ci
docker run --rm --network host -v "$PWD/tests/carga:/carga" grafana/k6 run /carga/carga.js
```

API, E2E e BDD rodam o seed antes de começar (pode ser pulado com `SEM_SEED=1`). Para a11y
e carga, rode antes `docker compose exec api npm run seed`, como o CI faz.

### Evidência do pipeline

O workflow `.github/workflows/testes.yml` tem 5 jobs (`api`, `e2e`, `bdd`, `carga` e
`a11y`). Cada um sobe o MedAgenda com Docker Compose, roda a suíte, roda os defeitos
conhecidos (menos a carga, que não tem) e guarda os relatórios como artefato (`relatorio-api`, `relatorio-e2e`,
`relatorio-bdd`, `relatorio-carga` e `relatorio-a11y`).

Última execução, todos os jobs verdes:
https://github.com/MuriloAlvesGD/plano-de-testes-MedAgenda/actions/runs/48152729592

| Job | Regressão | Defeitos conhecidos |
|---|---|---|
| api | 177 passaram | 52 falharam (esperado) |
| e2e | 6 passaram | 1 falhou (esperado) |
| bdd | 6 cenários passaram | 1 falhou (esperado) |
| a11y | 4 passaram | 1 falhou (esperado) |
| carga | thresholds atendidos | - |

O trabalho entrou no repositório por pull requests pequenos para a branch `dev`, sempre
com o CI verde antes do merge.

---

## 5. Resultados da execução

Foram 55 casos executados: 24 passaram, 31 falharam e nenhum ficou bloqueado. A
suspensão do plano (API fora do ar, login sem JWT ou seed com erro) não aconteceu.

### Por área

| Área | Casos | Passou | Falhou |
|---|---|---|---|
| Login e contas | 12 | 9 | 3 |
| Fichas de pacientes e médicos | 6 | 2 | 4 |
| Agendamento | 11 | 5 | 6 |
| Ciclo de vida e cancelamento | 6 | 2 | 4 |
| Prontuário e documentos | 4 | 1 | 3 |
| Matriz de permissões | 6 | 4 | 2 |
| Notificações | 2 | 0 | 2 |
| Relatórios | 3 | 0 | 3 |
| Assistente virtual | 2 | 0 | 2 |
| Não funcionais | 3 | 1 | 2 |

### Por requisito

O detalhe de cada requisito está em [rastreabilidade.md](rastreabilidade.md).

| Grupo | Total | Sem defeito | Com defeito | Parcial |
|---|---|---|---|---|
| Requisitos funcionais | 15 | 4 | 11 | 0 |
| Regras de negócio | 19 | 3 | 16 | 0 |
| Não funcionais | 7 | 4 | 3 | 0 |
| Linhas da matriz de permissões | 17 | 11 | 6 | 0 |

### Por perfil

Um caso pode usar mais de um perfil, então a soma passa de 55.

| Perfil | Casos | Passou | Falhou |
|---|---|---|---|
| Administrador | 17 | 12 | 5 |
| Secretária | 27 | 11 | 16 |
| Médico | 12 | 7 | 5 |
| Paciente | 20 | 8 | 12 |
| Sem login | 2 | 2 | 0 |

O que mais concentrou falhas foram as regras de negócio que a API deveria checar e não
checa: validações de cadastro, prazos (2h e 24h), limite de 3 consultas, retorno gratuito
e estados finais da consulta. Os fluxos felizes passaram em todos os perfis, tanto pela
API quanto pela interface.

---

## 6. Defeitos encontrados

Todos os 35 defeitos estão como issue no repositório (label `bug`), no modelo de relatório de defeito,
com o JSON da resposta e o link do run do CI que pegou a falha. Os relatórios completos
são as próprias issues.

| Severidade | Quantidade |
|---|---|
| Crítica | 3 |
| Alta | 10 |
| Média | 18 |
| Baixa | 4 |

| ID | Issue | Defeito | Severidade | Prioridade | Caso |
|---|---|---|---|---|---|
| DEF-001 | #7 | Conta desativada consegue fazer login | Alta | Alta | CT-003, CT-004 |
| DEF-002 | #12 | Agendamento aceita data e hora no passado | Média | Média | CT-021 |
| DEF-003 | #13 | Consulta pode terminar depois do fim da agenda do médico | Média | Média | CT-022 |
| DEF-004 | #14 | Agenda aceita consultas sobrepostas em parte | Alta | Alta | CT-023 |
| DEF-005 | #17 | Token de conta desativada continua valendo | Alta | Alta | CT-004 |
| DEF-006 | #18 | Troca da própria senha aceita senha fraca | Média | Alta | CT-012 |
| DEF-007 | #20 | Cadastro aceita CPF repetido | Média | Média | CT-014 |
| DEF-008 | #21 | Cadastro aceita CPF inválido | Média | Média | CT-014 |
| DEF-009 | #22 | Cadastro aceita data de nascimento no futuro | Média | Média | CT-015 |
| DEF-010 | #23 | Cadastro aceita telefone fora do formato | Baixa | Baixa | CT-016 |
| DEF-011 | #24 | Busca de paciente por CPF não encontra nada | Média | Média | CT-017 |
| DEF-012 | #26 | Portal deixa agendar com menos de 2h de antecedência | Média | Alta | CT-026 |
| DEF-013 | #27 | Consulta confirmada não conta no limite de 3 consultas | Média | Média | CT-027 |
| DEF-014 | #28 | Retorno gratuito liberado sem consulta realizada | Alta | Alta | CT-028 |
| DEF-015 | #30 | Médico consegue iniciar atendimento fora do dia da consulta | Média | Média | CT-031 |
| DEF-016 | #31 | Consultas em estado final podem ser canceladas | Alta | Alta | CT-033 |
| DEF-017 | #32 | Paciente cancela com menos de 24h de antecedência | Média | Média | CT-034 |
| DEF-018 | #33 | Cancelamento aceito sem motivo | Média | Média | CT-035 |
| DEF-019 | #35 | Prontuário aceita atestado com -1 dia | Média | Média | CT-036 |
| DEF-020 | #36 | Outro médico consegue registrar o prontuário da consulta | Crítica | Alta | CT-037 |
| DEF-021 | #37 | Data nos PDFs sai com vírgula entre data e hora | Baixa | Baixa | CT-039, CT-046, CT-055 |
| DEF-022 | #38 | Texto do atestado termina com vírgula e ponto | Baixa | Baixa | CT-039 |
| DEF-023 | #40 | Secretária vê o prontuário no detalhe da consulta | Crítica | Alta | CT-041 |
| DEF-024 | #41 | Médico muda o próprio valor da consulta pelo perfil | Alta | Alta | CT-044 |
| DEF-025 | #43 | Relatórios deixam o último dia do período de fora | Alta | Alta | CT-048, CT-050 |
| DEF-026 | #44 | Taxa de faltas calculada sobre o total de consultas | Média | Média | CT-048 |
| DEF-027 | #45 | Financeiro aceita período de 366 dias | Baixa | Baixa | CT-049 |
| DEF-028 | #46 | Financeiro conta consulta cancelada como atendimento e receita | Alta | Alta | CT-050 |
| DEF-029 | #47 | Marcar todas como lidas deixa notificações não lidas | Média | Média | CT-047 |
| DEF-030 | #49 | Assistente não orienta SAMU com urgência em maiúsculas | Crítica | Alta | CT-051 |
| DEF-031 | #50 | Assistente informa a consulta mais distante como próxima | Média | Média | CT-052 |
| DEF-032 | #51 | Lembrete enviado para consulta cancelada | Média | Média | CT-046 |
| DEF-033 | #53 | Envios simultâneos criam consultas duplicadas | Alta | Alta | CT-053 |
| DEF-034 | #56 | Lista de consultas mostra o horário em UTC | Alta | Alta | CT-055 |
| DEF-035 | #62 | Botão do sino sem nome acessível | Média | Média | CT-055 |

Também comentamos em issues que já existiam dois casos novos com a mesma causa: o retorno
grátis liberado quando a consulta anterior foi cancelada (#28, achado pelo BDD) e a data
com vírgula também nas notificações (#37).

---

## 7. Testes não funcionais

### Desempenho (RNF03)

k6 com rampa até 50 usuários e 45 s no pico, alternando horários
livres (paciente) e agenda do dia (secretária). No CI: 5.753 requisições, p95 de 7,33 ms
no geral (7,86 ms na agenda e 6,55 ms nos horários) e 0% de erro. Passou com bastante
folga. Fica a ressalva de que o teste roda na mesma máquina do sistema e com o banco do
seed, então mede a API e não a rede da clínica. No JMeter, a carga com 50 usuários também
passou (p95 de 6 ms nos horários livres e 7 ms na agenda, sem erros); o stress mostrou
capacidade de 1.000 usuários e ruptura em 1.400 ([jmeter.md](jmeter.md)).

### Acessibilidade (RNF04)

O axe não achou violação WCAG 2.1 A/AA nas 4 telas com a Ana.
Ao repetir com um paciente sem notificações, apareceu o botão do sino sem nome acessível
(DEF-035), que o leitor de tela anuncia só como "botão". Pelo teclado deu para fazer login
e agendar só com Tab e Enter, com o foco visível e numa ordem lógica. Observações que não
viraram defeito: o Esc não fecha o painel de cancelamento nem o menu do celular, o login
não tem landmark `main` e o contraste ficou como "incompleto" no axe (não medimos a razão
de contraste).

### Segurança e privacidade (RNF02)

Passaram: a senha ou o hash nunca aparecem nas
respostas, os erros não mostram stack trace nem nome de arquivo, rotas sem token dão 401,
o token vence em 8 horas e um paciente não acessa os dados de outro. Falharam:

- a secretária vê o prontuário no detalhe da consulta (DEF-023, crítico, LGPD);
- outro médico registra prontuário em consulta que não é dele (DEF-020, crítico);
- conta desativada continua entrando e o token antigo continua valendo (DEF-001 e DEF-005);
- a troca da própria senha aceita senha fraca (DEF-006).

### Compatibilidade (RNF05)

No Chromium (08/12) e no Brave 159 (12/12) o fluxo de agendar
funciona em 1280 px e 390 px, sem rolagem lateral e com o menu ☰. Conforme registrado nas
notas de revisão, o Firefox foi removido do escopo de teste do RNF05, mantendo apenas
Chrome/Chromium e Brave — portanto, o RNF05 **Passou**. Em todas as larguras a lista
"Minhas consultas" mostra o horário em UTC, 3 horas adiantado (DEF-034, ligado à RN19).

### Sem duplicação (RNF06)

Na tela, o duplo clique em Confirmar cria só uma consulta.
Pela API, dois envios ao mesmo tempo criam duas consultas no mesmo horário (DEF-033).

### Mensagens em português (RNF07)

Todas as respostas de erro que conferimos vieram em português e sem detalhe interno.
Passou.

---

## 8. Parecer de validação e riscos remanescentes

**Parecer: o MedAgenda NÃO está pronto para uso na clínica.**

### Critérios de saída do plano

| Critério | Situação |
|---|---|
| SAI-01 - 100% dos casos executados, cobrindo RF, RN, matriz e RNF | Atendido. 55 de 55 executados; compatibilidade do CT-055 validada em Chromium e Brave (escopo revisado do RNF05) |
| SAI-02 - Todo caso com situação, data e evidência | Atendido (`casos-de-teste.md` e artefatos do CI) |
| SAI-03 - 100% das falhas como issue no padrão de relatório de defeito | Atendido. 35 issues com evidência e run do CI |
| SAI-04 - Suítes no GitHub Actions a cada push com artefatos e k6 | Atendido. 5 jobs verdes com relatórios |

Os critérios de saída foram atendidos, então a execução dos testes está encerrada. Liberar
o sistema já é outra decisão, e pela regra de severidade do plano ainda ficaram abertos
defeitos que atingem direto o paciente:

- DEF-020 (#36) - Outro médico consegue registrar o prontuário da consulta (Crítica)
- DEF-023 (#40) - Secretária vê o prontuário no detalhe da consulta (Crítica)
- DEF-030 (#49) - Assistente não orienta SAMU com urgência em maiúsculas (Crítica)
- DEF-001 (#7) - Conta desativada consegue fazer login (Alta)
- DEF-004 (#14) - Agenda aceita consultas sobrepostas em parte (Alta)
- DEF-005 (#17) - Token de conta desativada continua valendo (Alta)
- DEF-014 (#28) - Retorno gratuito liberado sem consulta realizada (Alta)
- DEF-016 (#31) - Consultas em estado final podem ser canceladas (Alta)
- DEF-024 (#41) - Médico muda o próprio valor da consulta pelo perfil (Alta)
- DEF-025 (#43) - Relatórios deixam o último dia do período de fora (Alta)
- DEF-028 (#46) - Financeiro conta consulta cancelada como atendimento e receita (Alta)
- DEF-033 (#53) - Envios simultâneos criam consultas duplicadas (Alta)
- DEF-034 (#56) - Lista de consultas mostra o horário em UTC (Alta)

### Riscos do plano que se confirmaram

| Risco | Situação depois do teste |
|---|---|
| RSK-01 - Prontuário acessado por quem não pode | Confirmado (DEF-020, DEF-023) |
| RSK-02 - Urgência sem SAMU por acento ou caixa | Confirmado (DEF-030) |
| RSK-03 - Dois agendamentos no mesmo horário | Confirmado (DEF-004, DEF-033) |
| RSK-04 - Receita/atestado errado ou antes da hora | Parcial: bloqueio antes da hora funciona; formato da data e do atestado com erro (DEF-021, DEF-022) |
| RSK-05 - Cobrança errada de retorno | Confirmado (DEF-014) |
| RSK-06 - Relatório financeiro errado ou PDF diferente da tela | Confirmado no cálculo (DEF-025, DEF-028); o PDF bate com a tela |
| RSK-07 - Horário em UTC | Confirmado na lista de consultas (DEF-034) |
| RSK-08 - Antecedência de 2h e 24h | Confirmado (DEF-012, DEF-017) |
| RSK-09 - Hash de senha ou stack trace exposto | Não aconteceu |
| RSK-10 - Burlar o limite de 3 consultas | Confirmado (DEF-013) |
| RSK-11 - Lentidão com 50 usuários | Não aconteceu |
| RSK-12 - Acessibilidade e validações de cadastro | Confirmado (DEF-007 a DEF-010, DEF-019, DEF-035) |

### Condições para mudar o parecer

1. Corrigir os 3 críticos e os 10 altos.
2. Rodar `npm run test:defeitos` em cada suíte: os testes desses defeitos têm que passar.
   Depois tirar a marca `(DEF-xxx)` para que eles entrem na regressão.
3. Rodar a regressão completa no CI de novo, para ver se a correção não quebrou outra
   coisa.
4. Os médios podem sair numa segunda versão, mas a clínica precisa saber deles (prazos de
   2h e 24h, limite de consultas e validações de cadastro), porque hoje dependem da
   recepção conferir na mão.
5. Os baixos (formato da data nos PDFs, texto do atestado, telefone e período de 366 dias)
   não seguram a liberação.

---

## 9. Lições aprendidas

- No começo vários testes usavam o mesmo paciente e o mesmo médico, e falhavam com 409
  dependendo da ordem em que rodavam. Quando cada teste passou a criar os próprios dados,
  a suíte ficou estável e parou de depender do dia.
- O fuso horário deu trabalho. O MedAgenda guarda em UTC e mostra em Brasília, e calcular
  "hoje" ou "daqui a 2h" do jeito errado fazia o teste falhar, ou passar por acaso. Foi
  conferindo isso que achamos a lista em UTC (DEF-034).
- Antes de abrir a issue, vale conferir o número na mão. No financeiro, a primeira
  impressão no exploratório era que as faltas entravam na receita. Comparando consulta
  por consulta, vimos que eram as canceladas e que o último dia ficava de fora (DEF-025 e
  DEF-028).
- O usuário escolhido para o teste pode esconder defeito. O axe passou limpo com a Ana
  porque ela tinha notificações, e com um paciente novo apareceu o sino sem nome
  (DEF-035). Vale testar com dados vazios também.
- O lembrete chegou entre 2 e 4 minutos. Com uma espera curta o teste ficava instável,
  então aumentamos para até 6 minutos.
- Separar a regressão dos defeitos conhecidos deixou o CI útil: ele fica verde quando nada
  novo quebra e continua rodando os 55 testes que mostram os defeitos em aberto.
- Trabalhar em lotes pequenos, cada um com PR e CI, facilitou a revisão e deixou cada
  defeito ligado ao run que o pegou.
