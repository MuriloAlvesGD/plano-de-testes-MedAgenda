# Checklist manual - CT-055 (RNF03, RNF04, RNF05, RNF06)

Duas rodadas, as duas com o MedAgenda no Docker (Windows 11) e paciente e médico novos
criados pela API:

| Rodada | Data e hora (Brasília) | Navegador | Larguras |
|---|---|---|---|
| 1 | 08/12/2026 | Chromium do Playwright | 1280 px e 390 px |
| 2 | 12/12/2026, das 12:41 às 12:42 | Brave 159.0.8154.59 | 1280 px e 390 px |

Os prints ficam em [evidencias/](evidencias/). O registro com horário de cada passo da
rodada no Brave está em [evidencias/brave-roteiro.log](evidencias/brave-roteiro.log).

## 1. Carga (RNF03) - automatizado

k6 com 50 usuários nos horários livres e na agenda do dia (job `carga` do CI).
Resultado no CI: p95 7,33 ms (limite 800 ms), 0% de erro em 5.753 requisições. **Passou.**

Carga e stress no JMeter estão em [jmeter.md](jmeter.md).

## 2. Acessibilidade (RNF04)

axe-core (WCAG 2.1 A/AA) nas 4 telas com a Ana (job `a11y`): sem violações.

Achados fora da suíte:

| # | Achado | Situação |
|---|---|---|
| A1 | Paciente sem notificação não lida: o botão do sino fica sem nome acessível (axe `button-name`, crítico, WCAG 4.1.2) em todas as telas | Defeito, DEF-035 (#62). O teste do axe com esse paciente ficou marcado como defeito conhecido |
| A2 | Login sem landmark `main` (axe best-practice, não é WCAG) | Observação |
| A3 | Contraste de cor ficou "incompleto" no axe (ele não decide sozinho) | Conferir no olho |

<img src="evidencias/1280-sino-sem-nome.png" width="600" alt="Sino sem nome acessível">

A1 - Tela de agendar de um paciente sem notificações: o botão do sino no topo não tem nome
acessível (Chromium, 1280 px).

Teclado (só Tab, Enter e Esc):

| Passo | Resultado |
|---|---|
| Login só com Tab e Enter | Ok, foco visível em e-mail, senha e Entrar |
| Agendar só com teclado (médico, data, horário com Enter, Confirmar com Enter) | Ok, consulta criada |
| Ordem do Tab na tela de agendar | Menu, perfil, Sair, Médico, Data, Tipo, Motivo, horários. Ordem lógica |
| Foco visível | Visível em todos os controles da aplicação |
| Esc fecha o painel de cancelamento | Não fecha. O painel não é modal e o botão Voltar é alcançável pelo Tab. Observação |
| Esc fecha o menu no celular | Não fecha, só tocando fora ou no botão. Observação |

**Situação do RNF04: Falhou (DEF-035).**

## 3. Compatibilidade (RNF05)

| Ambiente | Agendar | Lista | Menu | Rolagem lateral |
|---|---|---|---|---|
| Chromium 1280 px (08/12) | Ok | Horário em UTC (DEF-034) | Ok | Não |
| Chromium 390 px (08/12) | Ok | Horário em UTC (DEF-034) | Abre no ☰ | Não |
| Brave 159, 1280 px (12/12) | Ok | Horário em UTC (DEF-034) | Ok | Não |
| Brave 159, 390 px (12/12) | Ok | Horário em UTC (DEF-034) | Abre no ☰ | Não |

Obs.: no Chromium do Playwright o campo de data aparece como mm/dd/aaaa porque segue o
idioma do navegador. No Brave em português ele aparece como dd/mm/aaaa.

### Prints no Brave, 1280 px

| Login | Início | Agendar |
|---|---|---|
| <img src="evidencias/brave-1280-login.png" width="260"> | <img src="evidencias/brave-1280-inicio.png" width="260"> | <img src="evidencias/brave-1280-agendar.png" width="260"> |

| Detalhe (depois do duplo clique) | Minhas consultas | Notificações |
|---|---|---|
| <img src="evidencias/brave-1280-detalhe.png" width="260"> | <img src="evidencias/brave-1280-lista.png" width="260"> | <img src="evidencias/brave-1280-notificacoes.png" width="260"> |

### Prints no Brave, 390 px

| Login | Início | Menu ☰ | Agendar |
|---|---|---|---|
| <img src="evidencias/brave-390-login.png" width="160"> | <img src="evidencias/brave-390-inicio.png" width="160"> | <img src="evidencias/brave-390-menu.png" width="160"> | <img src="evidencias/brave-390-agendar.png" width="160"> |

| Detalhe | Minhas consultas | Notificações |
|---|---|---|
| <img src="evidencias/brave-390-detalhe.png" width="160"> | <img src="evidencias/brave-390-lista.png" width="160"> | <img src="evidencias/brave-390-notificacoes.png" width="160"> |

### Prints no Chromium (08/12)

| 1280 px - Início | 1280 px - Minhas consultas | 1280 px - Notificações |
|---|---|---|
| <img src="evidencias/1280-inicio.png" width="260"> | <img src="evidencias/1280-lista.png" width="260"> | <img src="evidencias/1280-notificacoes.png" width="260"> |

| 390 px - Login | 390 px - Início | 390 px - Menu ☰ | 390 px - Agendar | 390 px - Lista |
|---|---|---|---|---|
| <img src="evidencias/390-login.png" width="130"> | <img src="evidencias/390-inicio.png" width="130"> | <img src="evidencias/390-menu.png" width="130"> | <img src="evidencias/390-agendar.png" width="130"> | <img src="evidencias/390-lista.png" width="130"> |

**Situação do RNF05: Passou.** Chromium (Chrome) e Brave 159 funcionaram nas duas larguras (`1280 px` e `390 px`), sem rolagem lateral (escopo revisado nas notas de revisão para validar somente Chrome/Chromium e Brave, removendo o Firefox).

## 4. Datas e valores (RN19)

| Onde | Mostra | Situação |
|---|---|---|
| Detalhe da consulta | 11/12/2026, 10:00 | Ok (vírgula, DEF-021) |
| Lista Minhas consultas | 11/12/2026 13:00 | DEF-034 |
| Notificação | "agendada para 11/12/2026, 10:00." | Vírgula, DEF-021 |
| Valor | R$ 200,00 | Ok |

No Brave (12/12) a consulta foi marcada para 15/12/2026 às 10:00 e a lista mostrou
"15/12/2026 13:00", o mesmo defeito DEF-034.

| Detalhe: 10:00 (Chromium) | Lista: 13:00 (Chromium) |
|---|---|
| <img src="evidencias/1280-detalhe.png" width="380"> | <img src="evidencias/1280-lista.png" width="380"> |

## 5. Meu perfil

Nome e telefone alterados e salvos, continuam depois do F5. **Passou.**

<img src="evidencias/1280-perfil.png" width="500" alt="Meu perfil salvo">

## 6. Duplo clique na tela (RNF06)

Duplo clique em Confirmar agendamento: criou **1** consulta, no Chromium (08/12) e no
Brave (12/12, nas duas larguras). A tela segura o segundo clique. Pela API, envios
simultâneos ainda duplicam (DEF-033).

<img src="evidencias/1280-duplo-clique.png" width="500" alt="Uma consulta após duplo clique">

## Roteiro usado no Brave

Paciente e médico novos criados pela API, prints em cada passo:

1. Tela de login
2. Tela inicial (no celular, abrir o menu ☰ e ver se dá para rolar a tela para o lado)
3. Agendar consulta: escolher médico, data e o horário das 10:00 (print antes de confirmar)
4. Dar duplo clique em Confirmar agendamento e ver o detalhe
5. Minhas consultas: conferir se foi criada uma consulta só e se o horário bate com o detalhe
6. Notificações

## Pendente

Lembrete (qualquer navegador, pela recepção com a joana):

1. Agendar uma consulta do carlos para daqui a umas 5 horas
2. Depois de 10 minutos, logar como carlos e ver se chegou um lembrete só
3. Esperar mais 10 minutos e conferir que não chegou outro. Depois cancelar a consulta
