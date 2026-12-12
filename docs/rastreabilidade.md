# Matriz de Rastreabilidade - MedAgenda

Liga cada requisito (RF, RN, RNF e linhas da matriz de permissões) aos casos de teste de
[casos-de-teste.md](casos-de-teste.md), aos cenários de [gherkin.md](gherkin.md), às sessões de
[exploratorios.md](exploratorios.md) e aos testes de desempenho de [jmeter.md](jmeter.md). A coluna "Situação" foi preenchida na execução de 08/12/2026:
"Passou" quando todos os casos do requisito passaram e "Falhou" com os defeitos achados.

## Requisitos funcionais

| Requisito | Casos de teste | Outros artefatos | Situação |
|---|---|---|---|
| RF01 - Login e logout | CT-001, CT-002 | | Passou |
| RF02 - Admin gerencia contas | CT-004, CT-007 | | Falhou (DEF-001, DEF-005) |
| RF03 - Recepção cadastra, busca e edita fichas | CT-017, CT-044 | | Falhou (DEF-011, DEF-024) |
| RF04 - Médicos ativos e horários livres | CT-019 | | Passou |
| RF05 - Recepção agenda (horário livre ou encaixe) | CT-019, CT-020 | | Passou |
| RF06 - Paciente agenda pelo portal | CT-025, CT-026 | | Falhou (DEF-012) |
| RF07 - Confirmar, falta e cancelar com motivo | CT-030, CT-034, CT-035 | | Falhou (DEF-018) |
| RF08 - Atendimento e prontuário | CT-030 | | Falhou (DEF-015, DEF-020) |
| RF09 - PDFs (comprovante, receita, atestado) | CT-038, CT-039 | Sessão 2 | Falhou (DEF-021, DEF-022) |
| RF10 - Painel inicial por perfil | CT-001, CT-045 | | Passou |
| RF11 - Notificações e sino | CT-046, CT-047 | Sessão 1 | Falhou (DEF-029) |
| RF12 - Lembrete 24 horas antes | CT-046 | | Falhou (DEF-032) |
| RF13 - Assistente virtual | CT-052 | Sessão 1 | Falhou (DEF-031) |
| RF14 - Meu perfil | CT-012, CT-055 | | Falhou (DEF-006) |
| RF15 - Relatórios na tela e em PDF | CT-043, CT-048, CT-050 | Sessão 2 | Falhou (DEF-025, DEF-028) |

## Regras de negócio

| Regra | Casos de teste | Outros artefatos | Situação |
|---|---|---|---|
| RN01 - Único admin, conta ligada a ficha | CT-007, CT-008 | | Passou |
| RN02 - E-mail único sem diferenciar caixa | CT-009 | | Passou |
| RN03 - Regra de senha | CT-010, CT-011, CT-012 | | Falhou (DEF-006) |
| RN04 - Conta desativada não entra | CT-003, CT-004 | | Falhou (DEF-001, DEF-005) |
| RN05 - Validação da ficha | CT-013, CT-014, CT-015, CT-016 | | Falhou (DEF-007, DEF-008, DEF-009, DEF-010) |
| RN06 - Validação do médico | CT-018 | | Passou |
| RN07 - Regras de agendamento | CT-020, CT-021, CT-022, CT-023, CT-024, CT-053 | | Falhou (DEF-002, DEF-003, DEF-004, DEF-033) |
| RN08 - 2 horas de antecedência no portal | CT-026 | | Falhou (DEF-012) |
| RN09 - Máximo de 3 consultas futuras | CT-027 | Gherkin RN09 | Falhou (DEF-013) |
| RN10 - Primeira consulta e retorno | CT-028, CT-029 | Gherkin RN10 (Esquema do Cenário), tests/bdd | Falhou (DEF-014) |
| RN11 - Ciclo de vida da consulta | CT-024, CT-030, CT-031, CT-032, CT-033 | | Falhou (DEF-015, DEF-016) |
| RN12 - Paciente cancela até 24 horas antes | CT-034 | | Falhou (DEF-017) |
| RN13 - Prontuário e dias de atestado | CT-036, CT-037 | | Falhou (DEF-019, DEF-020) |
| RN14 - Regras dos PDFs | CT-038, CT-039 | Sessão 2 | Falhou (DEF-022) |
| RN15 - Notificações e lembrete | CT-046, CT-047 | Sessão 1 | Falhou (DEF-029, DEF-032) |
| RN16 - Relatório de consultas | CT-048 | Sessão 2 | Falhou (DEF-025, DEF-026) |
| RN17 - Relatório financeiro | CT-049, CT-050 | Sessão 2 | Falhou (DEF-025, DEF-027, DEF-028) |
| RN18 - Assistente virtual | CT-051, CT-052 | Gherkin RN18 (Esquema do Cenário), Sessão 1 | Falhou (DEF-030, DEF-031) |
| RN19 - Datas e valores | CT-039, CT-055 | Sessão 2 | Falhou (DEF-021, DEF-022, DEF-034) |

## Requisitos não funcionais

| Requisito | Casos de teste | Outros artefatos | Situação |
|---|---|---|---|
| RNF01 - Padrão de status da API | CT-002, CT-005, CT-009, CT-014, CT-023, CT-040, CT-054 | | Passou |
| RNF02 - Segurança e LGPD | CT-005, CT-006, CT-041, CT-042, CT-054 | | Falhou (DEF-020, DEF-023) |
| RNF03 - Desempenho (k6 e JMeter) | CT-055 | [jmeter.md](jmeter.md): carga com 50 usuários e stress em degraus | Passou |
| RNF04 - Acessibilidade (axe + teclado) | CT-055 | [checklist-manual.md](checklist-manual.md) | Falhou (DEF-035) |
| RNF05 - Chrome/Chromium e Brave, 1280 e 390 px | CT-055 | [checklist-manual.md](checklist-manual.md): prints do Chromium e do Brave | Passou (escopo revisado: Chrome/Chromium e Brave) |
| RNF06 - Sem duplicação | CT-053 | | Falhou (DEF-033) |
| RNF07 - Mensagens de erro em português | CT-002, CT-035, CT-054 | | Passou |

## Matriz de permissões

| Linha da matriz | Casos de teste | Situação |
|---|---|---|
| Criar contas de acesso | CT-007 | Passou |
| Editar contas, ativar/desativar, redefinir senha | CT-004, CT-011 | Falhou (DEF-001, DEF-005) |
| Cadastrar e editar fichas | CT-044 | Passou |
| Ver fichas de pacientes | CT-044 | Passou |
| Ver consultas | CT-042 | Passou |
| Agendar consulta | CT-025, CT-040, CT-044 | Passou |
| Confirmar consulta e registrar falta | CT-040 | Passou |
| Cancelar consulta | CT-034, CT-040 | Falhou (DEF-017) |
| Iniciar/finalizar atendimento, registrar prontuário | CT-037, CT-040 | Falhou (DEF-020) |
| Ver prontuário | CT-041 | Falhou (DEF-023) |
| Baixar comprovante, receita e atestado | CT-038, CT-042 | Passou |
| Relatório de consultas | CT-043 | Passou |
| Relatório financeiro | CT-043 | Passou |
| Alterar o próprio nome, telefone e senha | CT-012, CT-055 | Falhou (DEF-006) |
| Alterar valor, duração, agenda e CRM do médico | CT-044 | Falhou (DEF-024) |
| Usar notificações e assistente virtual | CT-046, CT-047, CT-051, CT-052 | Passou |
| Interface mostra só as opções do perfil | CT-045 | Passou |

## Riscos do plano (RSK-01 a RSK-12) x casos

| Risco | Casos que mitigam | Defeitos encontrados |
|---|---|---|
| RSK-01 - Prontuário acessado por quem não pode | CT-037, CT-041, CT-042 | DEF-020, DEF-023 |
| RSK-02 - Urgência sem SAMU por acento ou caixa | CT-051 | DEF-030 |
| RSK-03 - Dois agendamentos no mesmo horário | CT-023, CT-053 | DEF-004, DEF-033 |
| RSK-04 - Receita/atestado errado ou antes da hora | CT-038, CT-039 | DEF-021, DEF-022 |
| RSK-05 - Cobrança errada de retorno | CT-028, CT-029 | DEF-014 |
| RSK-06 - Relatório financeiro errado ou PDF diferente da tela | CT-050 | DEF-025, DEF-028 |
| RSK-07 - Horário em UTC em vez de Brasília | CT-039, CT-055 | DEF-034 |
| RSK-08 - Antecedência de 2h e 24h | CT-026, CT-034 | DEF-012, DEF-017 |
| RSK-09 - Hash de senha ou stack trace exposto | CT-006, CT-054 | nenhum |
| RSK-10 - Burlar o limite de 3 consultas | CT-027 | DEF-013 |
| RSK-11 - Lentidão com 50 usuários | CT-055 | nenhum |
| RSK-12 - Acessibilidade e validações de cadastro | CT-013, CT-014, CT-015, CT-036, CT-055 | DEF-007, DEF-008, DEF-009, DEF-010, DEF-019, DEF-035 |

## Cobertura por perfil

| Perfil | Casos |
|---|---|
| Administrador | CT-001, CT-004, CT-006, CT-007, CT-008, CT-009, CT-010, CT-011, CT-018, CT-040, CT-042, CT-043, CT-044, CT-045, CT-048, CT-049, CT-050 |
| Secretária | CT-001, CT-003, CT-013 a CT-024, CT-027 a CT-029, CT-033 a CT-035, CT-040 a CT-046 |
| Médico | CT-001, CT-030 a CT-032, CT-036, CT-037, CT-040, CT-042 a CT-046 |
| Paciente | CT-001, CT-002, CT-012, CT-025 a CT-027, CT-034, CT-035, CT-038, CT-039, CT-040, CT-042 a CT-047, CT-051 a CT-053 |
| Sem login | CT-005, CT-040 |

## Resumo de cobertura

| Grupo | Total de requisitos | Cobertos | Não cobertos | Porcentagem de cobertura |
|---|---|---|---|---|
| Requisitos funcionais (RF01 a RF15) | 15 | 15 | 0 | 100,0% |
| Regras de negócio (RN01 a RN19) | 19 | 19 | 0 | 100,0% |
| Requisitos não funcionais (RNF01 a RNF07) | 7 | 7 | 0 | 100,0% |
| **Total geral da especificação** | **41** | **41** | **0** | **100,0%** |

*Nota de revisão sobre o RNF05:* a condição de teste no Firefox foi removida do escopo do plano na Entrega 2, mantendo a validação de compatibilidade exclusivamente em Chrome/Chromium e Brave nas larguras `1280 px` e `390 px` (ver [checklist-manual.md](checklist-manual.md) e [relatorio-final.md](relatorio-final.md)).

Complemento de rastreabilidade: **17 de 17 (100,0%)** linhas da matriz de permissões e **12 de 12 (100,0%)** riscos do plano (`RSK-01` a `RSK-12`) estão ligados a casos de teste executados.
