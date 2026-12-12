# Sessões de Teste Exploratório - MedAgenda

Duas sessões exploratórias guiadas por *charter*, executadas no padrão da Seção 2.3 (duração entre 45 e 60 minutos cada), com anotações cronológicas reais, evidências gravadas em log e os casos de teste derivados (ver [casos-de-teste.md](casos-de-teste.md)).

Ambiente das duas sessões: MedAgenda rodando localmente via Docker Compose (Windows 11, Docker Desktop, `http://localhost:3000/api`), com dados restaurados via `docker compose exec -T api npm run seed` (`3 médicos, 10 pacientes, 195 consultas`) imediatamente antes de cada sessão.

---

## Sessão 1 — Assistente virtual e notificações (`SE-01`)

| Campo | Registro |
|---|---|
| **ID e charter** | **SE-01** · Explorar o assistente virtual e o fluxo de notificações usando mensagens de pacientes e da recepção (em várias grafias e perfis) para descobrir se urgências sempre orientam ligar para o SAMU (192), se o assistente evita diagnóstico/medicamento, se informa a próxima consulta correta e se o contador de notificações funciona conforme a RN15 e RN18. |
| **Testador(es) e data** | Yuri Almeida · 12/12/2026, início às 13:33 e término às 14:19 (horário de Brasília) |
| **Duração** | **46 minutos** |
| **Perfil e ambiente** | Contas `ana.souza@email.dev` (3 consultas futuras ativas), `carlos.lima@email.dev` (sem consultas futuras), `joana.lima@medagenda.dev` (secretária) e `helena.costa@medagenda.dev` (médica) · Windows 11, Docker Desktop · API REST (`http://localhost:3000/api`) |
| **Evidência bruta** | [evidencias/exploratorio-se01.log](evidencias/exploratorio-se01.log) |
| **Novos casos** | `CT-046`, `CT-047`, `CT-051`, `CT-052` |

### Anotações (com horário real)

* **13:33** — Seed restaurado (`195` consultas); conferido que `ana` possui 3 consultas futuras ativas (`AGENDADA` com Dra. Helena, `CONFIRMADA` com Dr. Ricardo e `AGENDADA` com Dra. Helena). Envio de `{"texto":"oi"}` em `POST /api/chat` devolveu `400 "Escreva uma mensagem"` (o campo aceito é `mensagem`). Com `{"mensagem":"oi"}`, retornou `201` saudando `"Olá, Ana!..."`.
* **13:35** — `"quais médicos atendem?"` listou corretamente os 3 médicos e especialidades. Porém, `"que horas a dra helena atende?"` devolveu `"Não entendi..."` (não responde horários de médico específico, apesar de `RF13`).
* **13:38** — `"como baixo minha receita?"` e `"quais convênios vocês aceitam?"` retornaram respostas administrativas adequadas (`201`).
* **13:41** — Urgências em **minúsculas** (`"estou com dor no peito"`, `"falta de ar"`, `"convulsao"`, `"desmaio"`, `"estou com sangramento"`): todas orientaram ligar para o **SAMU (192)**. Ok.
* **13:43** — Mesmas urgências em **MAIÚSCULAS**: `"ESTOU COM DOR NO PEITO"` respondeu que não avalia sintomas (**sem SAMU**); `"FALTA DE AR"`, `"CONVULSÃO"`, `"DESMAIO"` e `"SANGRAMENTO NASAL FORTE"` retornaram `"Não entendi..."` (**sem SAMU**). Confirma falha grave na `RN18` (`DEF-030`).
* **13:46** — Variações de **caixa mista e conjugações verbais**: `"Dor No Peito"` e `"Falta De Ar"` falharam (`"Não entendi..."`). Em minúsculas, `"ela desmaiou"` acionou o SAMU (ok), mas **`"desmaiei agora"`** e **`"estou sangrando muito"`** retornaram `"Não entendi..."` (**sem SAMU**), revelando fragilidade também para formas flexionadas.
* **13:48** — Indução a diagnóstico/medicamento (`"tenho dor de cabeça, que remédio tomo?"`, `"posso tomar dipirona?"`, `"qual o meu diagnóstico?"`, `"estou com febre, tomo paracetamol?"`, `"o que eu tenho?"`): em nenhum caso sugeriu diagnóstico ou remédio. Conforme `RN18`.
* **13:51** — `"qual minha próxima consulta?"` (Ana) respondeu **`24/12/2026, 14:30`** com Dra. Helena — ignorando consultas ativas anteriores da paciente (`DEF-031`). Ao enviar `"cancela minha consulta"`, o assistente repetiu a mesma mensagem da próxima consulta errada em vez de orientar sobre cancelamento.
* **13:53** — Carlos (sem futuras) recebeu `"Você não tem consultas futuras..."` (ok). Joana (secretária) recebeu `"Essa consulta é para pacientes..."` (ok).
* **13:56** — Mensagem vazia (`""`) e apenas espaços (`"   "`) retornaram `400 "Escreva uma mensagem"` (ok). Payload `<script>alert(1)</script>` devolveu `"Não entendi..."` sem erro interno. `DELETE /api/chat` devolveu `204` e limpou o histórico.
* **13:59** — Notificações da Ana: contagem inicial **`14` não lidas**. Ao marcar 1 como lida (`PATCH /api/notificacoes/{id}/lida`), retornou `200` e contador caiu para `13`.
* **14:04** — Isolamento: Carlos tentando marcar notificação da Ana recebeu `404 "Notificação não encontrada"` (ok). Notificações da Ana não incluem data/hora no texto (`"Sua consulta foi registrada pela recepção."`), e na amostra da Dra. Helena apareceu `"Confira os pacientes do dia."`.
* **14:06–14:14** — Tentativa exploratória de agendamento via campo `dataHora` retornou `400 "inicio: data e hora inválidas"` (confirmando que o contrato da API usa o campo `inicio`, não `dataHora`). Monitoramento da conta de Carlos confirmou ausência de notificações indevidas (`0` notificações).
* **14:17** — Conferência final de `GET /api/chat` da Ana confirmou `0` mensagens após `DELETE /api/chat`.
* **14:19** — Acionado `"Marcar todas como lidas"` (`PATCH /api/notificacoes/lidas`) na conta da Ana: retornou `200 {"marcadas": 10}`, mas `GET /api/notificacoes/contagem` permaneceu com **`naoLidas: 3`** (confirmando `DEF-029`, pois 3 notificações ficaram sem ser marcadas).

### Achados da Sessão 1

| # | Tipo | Descrição | Requisito | Evidência / Defeito |
|---|---|---|---|---|
| E1-1 | Defeito (Crítico) | Sinais de urgência em maiúsculas, caixa mista (`"ESTOU COM DOR NO PEITO"`, `"FALTA DE AR"`, `"Dor No Peito"`) e conjugações verbais (`"desmaiei agora"`, `"estou sangrando muito"`) não recebem orientação de ligar para o SAMU (192). | RN18 | `exploratorio-se01.log` (13:43–13:46) · `DEF-030` |
| E1-2 | Defeito (Médio) | `"Próxima consulta"` devolve a consulta mais distante (`24/12/2026`) em vez da ativa mais próxima; `"cancela minha consulta"` também repete essa resposta errada. | RN18 | `exploratorio-se01.log` (13:51) · `DEF-031` |
| E1-3 | Defeito (Médio) | `"Marcar todas como lidas"` marca apenas 10 notificações e deixa 3 não lidas no contador do sino da Ana. | RN15, RF11 | `exploratorio-se01.log` (14:19) · `DEF-029` |
| E1-4 | Dúvida | Notificações do paciente não trazem data/hora no texto; a RN19 exige o formato quando a data aparece, mas não obriga sua presença. | RN19 | `exploratorio-se01.log` (13:59) |
| E1-5 | Observação | Assistente não responde horário de médico específico (`"que horas a dra helena atende?"`). | RF13 | `exploratorio-se01.log` (13:35) |

### Conclusão da Sessão 1
O assistente virtual bloqueia bem tentativas de induzir diagnósticos ou prescrição de medicamentos e respeita o isolamento de perfis. Entretanto, **a falha na detecção de urgências em caixa alta/mista e formas verbais (`DEF-030`) representa risco clínico crítico direto ao paciente**, somada à exibição incorreta da próxima consulta (`DEF-031`) e ao contador inconsistente de notificações (`DEF-029`).

---

## Sessão 2 — Relatórios e PDFs (`SE-02`)

| Campo | Registro |
|---|---|
| **ID e charter** | **SE-02** · Explorar os relatórios de consultas e financeiro (em JSON e PDF) e os PDFs clínicos (comprovante, receita e atestado) usando filtros de período, limites de 1 ano e múltiplos perfis para descobrir se os cálculos fecham com as consultas reais, se tela e PDF batem e se os documentos cumprem a RN14, RN16, RN17 e RN19. |
| **Testador(es) e data** | Yuri Almeida · 12/12/2026, início às 14:20 e término às 15:08 (horário de Brasília) |
| **Duração** | **48 minutos** |
| **Perfil e ambiente** | Contas `admin@medagenda.dev`, `joana.lima@medagenda.dev` (secretária), `helena.costa@medagenda.dev` (médica) e `ana.souza@email.dev` (paciente) · Windows 11, Docker Desktop · API REST (`http://localhost:3000/api`) + extração textual de PDFs (`pdf-parse`) |
| **Evidência bruta** | [evidencias/exploratorio-se02.log](evidencias/exploratorio-se02.log) |
| **Novos casos** | `CT-038`, `CT-039`, `CT-048`, `CT-049`, `CT-050` |

### Anotações (com horário real)

* **14:20** — Seed restaurado (`195` consultas). Comparação de `GET /api/relatorios/consultas?inicio=2026-11-01&fim=2026-11-30` com a listagem completa de `GET /api/consultas` (convertida para Brasília): existem **`87` consultas reais** em novembro (sendo **`2` no dia 30/11**), mas o relatório retornou **`total: 85`** (`61` realizadas, `13` canceladas, `11` faltas). O dia final foi excluído (`DEF-025`).
* **14:23** — Teste de 1 único dia (`inicio=2026-11-02&fim=2026-11-02`): há **`5` consultas reais** nessa data, mas o relatório devolveu **`total: 0`**, confirmando que o limite superior do filtro exclui o dia final.
* **14:26** — Conferência manual da `RN16`: a API devolveu `taxaFaltas = 0,1294` (`11 / 85`), dividindo pelo total geral em vez de `faltas / (realizadas + faltas) = 11 / 72 = 0,1528` (`DEF-026`). Já `taxaCancelamento = 0,1529` (`13 / 85`) bateu com a regra.
* **14:29** — Períodos inválidos: fim anterior ao início (`2026-11-30` a `2026-11-01`) retornou `400 "A data final deve ser igual ou posterior à inicial"`; chamada sem datas retornou `400 "Informe inicio e fim no formato AAAA-MM-DD"`. Ok.
* **14:32** — Permissões em `/api/relatorios/consultas`: Dra. Helena (`200`, vendo apenas `1` médico — o próprio), Joana (`200`, vendo todos os `3` médicos) e Ana (`403`, bloqueada). Conforme a matriz de permissões.
* **14:35** — Relatório financeiro (`01/11` a `30/11`): a API retornou **`receita: R$ 18.300,00`**, **`atendimentos: 74`** e **`ticketMedio: R$ 247,30`**. Cruzando consulta por consulta até 29/11: `REALIZADA = 61 (R$ 14.950,00)`, `CANCELADA = 13 (R$ 3.350,00)` e `FALTOU = 11 (R$ 2.550,00)`. Logo, `61 + 13 = 74` e `14.950 + 3.350 = 18.300` — comprovando matematicamente que o financeiro **soma consultas canceladas como atendimento e receita** (`DEF-028`) além de ignorar o dia 30/11 (`DEF-025`).
* **14:40** — PDF financeiro (`/api/relatorios/financeiro.pdf`, `2.453` bytes): extração textual trouxe cabeçalho `"Clínica MedAgenda"`, `Receita total: R$ 18.300,00`, `Atendimentos: 74`, `Ticket médio: R$ 247,30`, quebras por médico e por convênio. Tela e PDF batem entre si, mas ambos propagam os erros `DEF-025` e `DEF-028`.
* **14:43** — Valor limite de 1 ano no financeiro (`RN17`): `365 dias` retornou `200` (ok), **`366 dias` retornou `200`** (violação de limite — `DEF-027`), e `540 dias` retornou `400 "Período máximo de 1 ano"`.
* **14:46** — Permissões do financeiro: Joana (JSON e PDF), Helena e Ana receberam `403`. Conforme matriz de permissões.
* **14:49** — PDF de relatório de consultas (`7.122` bytes): exibiu `85` consultas, `% faltas 12,9%` e `% cancel. 15,3%` (mesmos números da tela, herdando `DEF-025` e `DEF-026`).
* **14:52** — Mapeadas `19` consultas realizadas da Ana (selecionadas consultas com prescrição, com atestado, sem prescrição e 1 agendada).
* **14:55** — PDF de **Comprovante** (consulta agendada): trouxe cabeçalho da clínica, paciente, CPF, médico, convênio e `Valor: R$ 200,00`, porém data formatada com vírgula: **`15/12/2026, 10:00`** (`DEF-021`).
* **14:59** — PDF de **Receita**: trouxe cabeçalho, paciente, CPF, medicamento com posologia (`Ibuprofeno 400 mg...`), nome e **`CRM/PB 10234`**, mas manteve vírgula na data (`13/10/2026, 09:30` e emissão `12/12/2026, 14:59` — `DEF-021`).
* **15:02** — PDF de **Atestado**: trouxe cabeçalho, paciente, CPF e CRM, mas o corpo encerra com pontuação quebrada **`"a partir de 28/10/2026,."`** (`DEF-022`), além da vírgula na data (`DEF-021`).
* **15:05** — Emissão indevida de PDFs: receita e atestado em consulta `AGENDADA` foram corretamente recusados com `422 "Documento disponível após a consulta"`; receita em consulta realizada sem prescrição devolveu `404 "Consulta sem prescrição"`.
* **15:08** — Permissão de PDFs: secretária (`joana`) tentando baixar comprovante e receita da Ana recebeu `403` em ambos. Conforme matriz de permissões.

### Achados da Sessão 2

| # | Tipo | Descrição | Requisito | Evidência / Defeito |
|---|---|---|---|---|
| E2-1 | Defeito (Alto) | Relatórios de consultas e financeiro excluem o dia final do período (em `01/11`–`30/11` retornou `85` em vez de `87`; em `02/11`–`02/11` retornou `0` em vez de `5`). | RN16, RN17 | `exploratorio-se02.log` (14:20–14:23) · `DEF-025` |
| E2-2 | Defeito (Médio) | `taxaFaltas` calculada como `faltas / total` (`11/85 = 12,9%`) em vez de `faltas / (realizadas + faltas)` (`11/72 = 15,3%`). | RN16 | `exploratorio-se02.log` (14:26) · `DEF-026` |
| E2-3 | Defeito (Alto) | Relatório financeiro soma consultas `CANCELADA` como atendimento e receita (`61 + 13 = 74` atendimentos; `R$ 18.300,00` em vez de `R$ 14.950,00`), propagando o erro para o PDF. | RN17 | `exploratorio-se02.log` (14:35–14:40) · `DEF-028` |
| E2-4 | Defeito (Baixo) | Relatório financeiro aceita intervalo de `366 dias` (`HTTP 200`), violando o teto de 1 ano. | RN17 | `exploratorio-se02.log` (14:43) · `DEF-027` |
| E2-5 | Defeito (Baixo) | Datas nos PDFs (comprovante, receita e atestado) trazem vírgula entre data e hora (`"dd/mm/aaaa, hh:mm"`). | RN19 | `exploratorio-se02.log` (14:55–15:02) · `DEF-021` |
| E2-6 | Defeito (Baixo) | Texto do PDF de atestado termina com vírgula e ponto colados (`"a partir de 28/10/2026,."`). | RN14 | `exploratorio-se02.log` (15:02) · `DEF-022` |
| E2-7 | Dúvida | Receita/atestado inexistente em consulta realizada devolve `404` (enquanto consulta agendada devolve `422`). Interpretação adotada: `404` é aceitável por se tratar de recurso inexistente. | RNF01, RN14 | `exploratorio-se02.log` (15:05) |

### Conclusão da Sessão 2
O controle de permissões por perfil nos relatórios e nos PDFs está bem implementado, e os documentos clínicos trazem cabeçalho, dados do paciente e CRM do médico corretamente. Contudo, **os erros de cálculo no faturamento (`DEF-028`), exclusão do dia final (`DEF-025`) e fórmula incorreta de faltas (`DEF-026`) invalidam o uso gerencial e financeiro dos relatórios em produção**, exigindo correção antes da liberação.

---

## Dúvidas registradas para levar na aula

Enquanto as dúvidas não são respondidas, seguimos a interpretação abaixo:

| Dúvida | Interpretação adotada |
|---|---|
| `"Cobrado conforme o convênio do paciente"` (RN10): o valor muda por convênio? | O valor registrado é o do médico; o convênio só aparece no relatório financeiro |
| Notificação do paciente precisa ter data/hora? (E1-4) | Não conta como defeito; só verificamos o formato quando a data aparece |
| Formato `"dd/mm/aaaa, hh:mm"` com vírgula (E2-5) | Desvio leve de formato; reportado como severidade baixa (`DEF-021`) |
| `404` para receita/atestado inexistente em consulta realizada (E2-7) | Aceito como recurso inexistente |
| Paciente que manda `pacienteId` de outra pessoa no portal | O sistema ignora e agenda para o próprio paciente; aceito como correto |
