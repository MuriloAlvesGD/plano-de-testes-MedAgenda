# Testes de carga e stress com o JMeter

Nesta parte a gente testou o backend do MedAgenda (a API) com o Apache JMeter, no próprio
computador do grupo, seguindo o guia passo a passo do JMeter (passos 1 a 11). Foram dois
testes: um de carga, com os 50 usuários do RNF03, e um de stress, subindo a carga em
degraus até a API quebrar e depois voltando para 50 usuários para ver se ela se recupera.

Os arquivos ficam na pasta `jmeter/` do repositório (ver a seção 9) e os prints usados aqui
ficam em `jmeter/prints/`.

## 1. Objetivo

| Pergunta | Teste | Resposta curta |
|---|---|---|
| Com 50 usuários simultâneos a API cumpre o RNF03? | Carga | Sim. p95 de 6 ms nos horários livres e 7 ms na agenda do dia, sem erros |
| Até quantos usuários a API cumpre o RNF03 (capacidade)? | Stress | 1.000 usuários |
| Em quantos usuários a API quebra (ruptura)? | Stress | 1.400 usuários pelo tempo (p95 da agenda passou de 5 s) e 1.600 pelos erros (passou de 5%) |
| A API se recupera quando a carga volta ao normal? | Stress | Sim. Com 50 usuários de novo o p95 voltou para 6 e 7 ms, sem erros e sem reiniciar nada |

## 2. Passo a passo executado

Seguimos os passos do guia na ordem. Tudo foi feito em 09/12/2026, de madrugada, com o
computador sem outros programas pesados abertos.

| Passo | O que fizemos | Resultado |
|---|---|---|
| 1 | Instalamos o Java 21 (Eclipse Temurin) marcando JAVA_HOME e PATH | `java -version` mostrou 21.0.13.1 |
| 2 | Baixamos o JMeter 5.6.3 (binário) e extraímos em `C:\ferramentas\apache-jmeter-5.6.3` | Conferimos o SHA-512 do zip com o publicado no site da Apache |
| 3 | Subimos o MedAgenda com `docker compose up` e conferimos a API | `/api/saude` respondeu `{"status":"ok"}` |
| 4 | Criamos a pasta `jmeter/` e o `usuarios.csv` com as 8 contas do guia | Sem o admin e sem o Pedro (conta desativada) |
| 5 | Montamos o `carga.jmx` com a árvore do guia (5.1 a 5.11) | Figura 1 |
| 6 | Testamos o plano com 1 usuário por 20 s | 9 requisições, todas com 200. O token veio no login e o horário livre foi chamado com o id de um médico de verdade |
| 7 | Rodamos o teste de carga sem interface, com o seed antes | 6.699 requisições em 5 min, 0 erros |
| 8 | Lemos o relatório HTML e conferimos o RNF03 | Tabela da seção 5 e Figura 3 |
| 9 | Montamos o `stress.jmx` com os degraus do guia | Figura 2 |
| 10 | Rodamos o stress com o `docker stats` gravando em paralelo | Ver a seção 6 |
| 11 | Analisamos os gráficos e o `.jtl` e escrevemos as conclusões | Seções 6 a 8 |

Uma coisa que mudou no meio do caminho: na primeira rodada do stress, com os degraus do
guia (50 até 800 usuários, 15 minutos), a API não quebrou. Foram 124.853 requisições e
nenhum erro. O guia diz que nesse caso é para continuar subindo, então montamos uma
segunda rodada com mais seis degraus de 200 usuários, até 2.000. A primeira rodada ficou
guardada como `stress-ate-800` e os números da seção 6 são da segunda rodada.

## 3. Ambiente

| Item | Valor |
|---|---|
| Processador | AMD Ryzen 7 5700X, 8 núcleos e 16 threads |
| Memória | 16 GB (o Docker Desktop tem 7,7 GB liberados para os contêineres) |
| Sistema operacional | Windows 11 Pro 10.0.26100 |
| Java | Eclipse Temurin 21.0.13.1 LTS |
| JMeter | 5.6.3 |
| Docker | 29.10.1 (Docker Desktop, 3 contêineres: web, api e mongo) |
| MedAgenda | API em Node.js 20 e MongoDB 7, do jeito que o professor entregou |

O JMeter e o MedAgenda rodaram na mesma máquina. Para o stress aumentamos a memória do
JMeter para 4 GB (variável HEAP), porque o padrão de 1 GB é pouco para 2.000 usuários
virtuais. Isso não muda nada na API.

## 4. Plano do teste

Cada usuário virtual faz login uma vez e depois repete, com uma pausa de 1 a 3 segundos
antes de cada ação: abre o painel inicial, olha quantas notificações não lidas tem, lista
os médicos, sorteia um deles, vê os horários livres desse médico para amanhã e consulta a
agenda de hoje. Qualquer resposta diferente de 200 conta como erro.

![Figura 1](../jmeter/prints/arvore-carga.png)

Figura 1. Árvore do plano de carga (`carga.jmx`) aberta no JMeter.

![Figura 2](../jmeter/prints/arvore-stress.png)

Figura 2. Árvore do plano de stress (`stress.jmx`). Cada degrau é um Thread Group com as
mesmas requisições da Figura 1.

| Requisição | Caminho | Observação |
|---|---|---|
| 01 Login | POST /api/auth/login | Uma vez por usuário. Guarda o token |
| 02 Painel inicial | GET /api/dashboard | |
| 03 Notificações não lidas | GET /api/notificacoes/contagem | |
| 04 Médicos ativos | GET /api/medicos | Sorteia um médico para a 05 |
| 05 Horários livres (RNF03) | GET /api/medicos/{id}/horarios?data=amanhã | Medida pelo RNF03 |
| 06 Agenda do dia (RNF03) | GET /api/consultas?data=hoje | Medida pelo RNF03 |

Cenário do teste de carga:

| Usuários | Ramp-up | Duração | Pausa | Timeout da resposta |
|---|---|---|---|---|
| 50 | 60 s | 300 s (5 min) | 1 a 3 s | 30 s |

Cenário do teste de stress (segunda rodada). Os seis primeiros degraus são os do guia; do
7 ao 12 foi o que acrescentamos porque a API aguentou os 800:

| Degrau | Usuários a mais | Ramp-up | Começa em | Fica até | Total no degrau |
|---|---|---|---|---|---|
| 1 | 50 | 20 s | 0 s | 1.620 s | 50 (fica até o fim e faz a recuperação) |
| 2 | 50 | 20 s | 120 s | 1.440 s | 100 |
| 3 | 100 | 20 s | 240 s | 1.440 s | 200 |
| 4 | 200 | 20 s | 360 s | 1.440 s | 400 |
| 5 | 200 | 20 s | 480 s | 1.440 s | 600 |
| 6 | 200 | 20 s | 600 s | 1.440 s | 800 |
| 7 a 12 | 200 cada | 20 s | 720 s a 1.320 s, de 2 em 2 min | 1.440 s | 1.000 a 2.000 |

Ou seja: cada degrau fica 2 minutos, o pico termina aos 24 minutos e os 3 minutos finais
são só com os 50 usuários do degrau 1. No total o teste durou 27 minutos.

## 5. Resultado do teste de carga

Execução em 09/12/2026 das 01:25:37 às 01:30:41, com o seed rodado antes.

| Requisição | Usuários | Amostras | Média (ms) | p95 (ms) | Erros (%) | Vazão (req/s) | RNF03 |
|---|---|---|---|---|---|---|---|
| 01 Login | 50 | 50 | 64,9 | 90,4 | 0,00 | 0,83 | |
| 02 Painel inicial | 50 | 1.349 | 7,5 | 11 | 0,00 | 4,54 | |
| 03 Notificações não lidas | 50 | 1.339 | 3,3 | 5 | 0,00 | 4,55 | |
| 04 Médicos ativos | 50 | 1.333 | 3,8 | 5 | 0,00 | 4,56 | |
| 05 Horários livres | 50 | 1.320 | 4,5 | 6 | 0,00 | 4,55 | Atende |
| 06 Agenda do dia | 50 | 1.308 | 4,7 | 7 | 0,00 | 4,55 | Atende |
| Total | 50 | 6.699 | 5,2 | 9 | 0,00 | 22,42 | |

![Figura 3](../jmeter/prints/carga-statistics.png)

Figura 3. Tabela Statistics do relatório HTML do teste de carga.

![Figura 4](../jmeter/prints/carga-response-times-over-time.png)

Figura 4. Response Times Over Time da carga. Depois que os 50 usuários entram, as linhas
ficam retas e baixas, sem tendência de subir.

![Figura 5](../jmeter/prints/carga-active-threads.png)

Figura 5. Active Threads Over Time da carga. A subida até 50 usuários no primeiro minuto e
depois estável até o fim.

![Figura 6](../jmeter/prints/carga-transactions-per-second.png)

Figura 6. Transactions Per Second da carga. Depois da subida dos 50 usuários, a vazão de
cada requisição fica estável até o fim do teste.

Conclusão sobre o RNF03: atendido. Com 50 usuários simultâneos o p95 dos horários
livres foi 6 ms e o da agenda do dia foi 7 ms, muito abaixo dos 800 ms, e não teve nenhum
erro (o limite é 1%). A requisição mais lenta foi o login, com média de 65 ms, mas ela
acontece uma vez só por usuário e não entra no RNF03.

## 6. Resultado do teste de stress

Execução em 09/12/2026 das 01:46:49 às 02:13:59, com o seed rodado antes. Para cada
degrau a gente pegou os números do `stress.jtl`, descartando os 20 s de ramp-up do começo
de cada degrau para medir o sistema já com todos os usuários dentro.

| Degrau | Usuários | p95 horários livres (ms) | p95 agenda do dia (ms) | Erros (%) | Vazão (req/s) | RNF03 |
|---|---|---|---|---|---|---|
| 1 | 50 | 5 | 6 | 0,00 | 25,0 | Atende |
| 2 | 100 | 5 | 6 | 0,00 | 49,6 | Atende |
| 3 | 200 | 5 | 6 | 0,00 | 100,1 | Atende |
| 4 | 400 | 8 | 8 | 0,00 | 199,8 | Atende |
| 5 | 600 | 19 | 19 | 0,00 | 295,2 | Atende |
| 6 | 800 | 111 | 101 | 0,00 | 380,8 | Atende |
| 7 | 1.000 | 310 | 295 | 0,00 | 426,7 | Atende |
| 8 | 1.200 | 806 | 801 | 0,00 | 414,8 | Não atende |
| 9 | 1.400 | 1.709 | 5.781 | 1,27 | 415,5 | Não atende |
| 10 | 1.600 | 11.831 | 11.630 | 5,53 | 406,3 | Não atende |
| 11 | 1.800 | 17.935 | 18.949 | 18,03 | 405,5 | Não atende |
| 12 | 2.000 | 20.491 | 22.000 | 24,95 | 433,6 | Não atende |
| Recuperação | 50 | 6 | 7 | 0,00 | 25,0 | Atende |

A coluna de erros é de todas as requisições do degrau. Olhando só as duas do RNF03, no
degrau de 1.400 os horários livres tiveram 1,91% de erro e a agenda 1,19%.

Na primeira rodada (até 800 usuários) os números bateram com estes: no degrau de 800 o
p95 foi 88 ms nos horários e 81 ms na agenda, também sem erro.

![Figura 7](../jmeter/prints/stress-active-threads.png)

Figura 7. Active Threads Over Time do stress. Dá para ver a escada: um degrau novo a cada
2 minutos até 2.000 usuários e a queda para 50 na recuperação.

![Figura 8](../jmeter/prints/stress-response-times-over-time.png)

Figura 8. Response Times Over Time do stress. Até uns 600 usuários as linhas ficam no chão.
A partir do degrau de 1.000 (que começou às 01:58:49) o tempo de todas as requisições
começa a subir e não volta mais até o fim do pico.

![Figura 9](../jmeter/prints/stress-percentiles-over-time.png)

Figura 9. Response Time Percentiles Over Time (respostas com sucesso). Os primeiros picos
aparecem na entrada de cada degrau, quando os 200 usuários novos fazem login juntos. O
p95 passa de 800 ms de forma contínua no degrau de 1.200 e chega a 30 s, que é o timeout,
a partir de 1.400.

![Figura 10](../jmeter/prints/stress-total-tps.png)

Figura 10. Total Transactions Per Second. A vazão cresce junto com os usuários até uns 450
req/s no degrau de 1.000 e depois para de crescer, mesmo entrando mais gente. A linha
vermelha de falhas aparece por volta das 02:03 (degrau de 1.400) e cresce até o fim do
pico.

![Figura 11](../jmeter/prints/stress-codes-per-second.png)

Figura 11. Response Codes Per Second. Até 1.200 usuários só aparece 200. Depois aparecem
os "Non HTTP response code" (tempo esgotado), o 404 e, a partir de 1.600, o 401.

![Figura 12](../jmeter/prints/stress-errors.png)

Figura 12. Tabela Errors do relatório do stress.

![Figura 13](../jmeter/prints/docker-stats-pico.png)

Figura 13. `docker stats` capturado no pico, às 02:09:59 (minuto 23 do teste, com 2.000
usuários). A api está em 109,88% de CPU e o mongo em 24,95%.

![Figura 14](../jmeter/prints/stress-statistics.png)

Figura 14. Tabela Statistics do relatório HTML do stress, com o total do teste inteiro
(todos os degraus e a recuperação juntos).

Como o print é um momento só, a gente também gravou o `docker stats` durante o teste
inteiro (`resultados/docker-stats-stress.csv`, uma leitura a cada 3 s mais ou menos). A
média por degrau ficou assim:

| Usuários | CPU api (média / máx.) | CPU mongo (média / máx.) | Memória api (máx.) |
|---|---|---|---|
| 50 | 9% / 26% | 11% / 56% | 142 MiB |
| 200 | 30% / 66% | 15% / 57% | 158 MiB |
| 400 | 55% / 103% | 22% / 64% | 165 MiB |
| 600 | 75% / 105% | 27% / 73% | 182 MiB |
| 800 | 92% / 105% | 32% / 79% | 182 MiB |
| 1.000 | 102% / 109% | 35% / 84% | 264 MiB |
| 1.400 | 104% / 112% | 35% / 85% | 286 MiB |
| 2.000 | 104% / 113% | 35% / 86% | 304 MiB |
| Recuperação | 10% / 106% | 12% / 55% | 284 MiB |

## 7. Análise

### Capacidade: 1.000 usuários

Foi o maior degrau em que os horários livres (310 ms) e
a agenda do dia (295 ms) ficaram abaixo de 800 ms e sem erro. No degrau seguinte, de
1.200, os dois passaram de 800 ms por pouco (806 e 801 ms), então ali o RNF03 já não é
cumprido.

### Ponto de ruptura: 1.400 usuários

O critério do nosso plano é erro acima de 5% ou p95
acima de 5 s. Com 1.400 usuários o p95 da agenda do dia foi 5,8 s e começaram os
primeiros "Read timed out" (a API demorou mais de 30 s para responder). Se a gente olhar
só os erros, eles passam de 5% no degrau de 1.600 (5,53%) e chegam a 25% com 2.000.

### Recuperação: a API voltou sozinha

Nos 3 minutos finais, com 50 usuários, o p95
voltou para 6 ms nos horários e 7 ms na agenda, que é praticamente o mesmo do teste de
carga, e os erros zeraram. O `docker compose ps` depois do teste mostrava os três
contêineres no ar desde antes dos testes, ou seja, nada caiu e nada foi reiniciado.

### Gargalo: a CPU do contêiner da API

A partir de uns 1.000 usuários a api fica parada
em volta de 100% de CPU (um núcleo inteiro) e não passa disso, enquanto o mongo fica em
35% e a memória sobra. Isso bate com a vazão, que para de crescer entre 420 e 450 req/s
justamente nesse degrau (Figura 10). A nossa hipótese é que a API roda em um processo
Node só, que usa um núcleo, então mesmo com o computador tendo 16 threads ela não consegue usar mais. O
banco não é o problema agora.

A requisição que piora primeiro é o login. Já no degrau de 600 usuários o p95 do
login foi 3,3 s, enquanto as outras estavam em 19 ms. No de 800 foi 8,9 s. Isso acontece
porque os 200 usuários novos de cada degrau fazem login quase juntos, e conferir a senha
é a operação mais pesada da API (no teste de carga o login já levava 65 ms, contra 4 ms
das outras). Olhando o `package.json` da API, ela usa a biblioteca bcryptjs, que calcula o
hash da senha em JavaScript, no mesmo processo que atende todas as outras requisições.
Enquanto ela confere senhas, o resto da fila espera. Por isso os picos das Figuras 7 e 8
aparecem sempre na entrada de cada degrau.

Depois do login, a mais lenta é o painel inicial (02). No degrau de 800 o p95 dela foi
212 ms, contra uns 100 ms das outras, porque ela faz várias consultas no banco para
montar a tela (contagens, agenda do dia, consultas a confirmar).

### Erros que apareceram

Todos a partir de 1.400 usuários (Figura 12):

| Erro | Quantidade | Requisição | A partir de | Por quê |
|---|---|---|---|---|
| Read timed out | 4.518 | Todas, inclusive o login | 1.400 | A API demorou mais que os 30 s do timeout que configuramos |
| 404 Not Found | 603 | 05 Horários livres | 1.400 | Quando a 04 estourou o tempo, o médico não foi sorteado e a 05 foi chamada com o valor padrão do extrator |
| 401 Unauthorized | 18.554 | 02 a 06 | 1.600 | O login estourou o tempo, o usuário ficou sem token e todas as chamadas dele depois disso deram 401 |
| Connection reset | 284 | Várias | 2.000 | A API começou a derrubar conexões |

Os 404 e os 401 são consequência do tempo esgotado, não são defeitos novos da API. Como o
login roda uma vez só por usuário (Once Only Controller), quem perdeu o login fica com
erro até o fim do teste. Isso faz o número de erros dos degraus de 1.600 para cima
parecer maior do que seria com pessoas de verdade, que tentariam entrar de novo. Mesmo
assim o primeiro sinal de quebra (o Read timed out em 1.400) é real.

Não apareceu nenhum erro 500 durante os testes.

## 8. Conclusões do grupo e sugestões para a equipe de desenvolvimento

O que a gente conclui com o JMeter é que, para o tamanho da clínica, o desempenho do
MedAgenda está bom. O RNF03 pede 50 usuários com p95 abaixo de 800 ms e a API respondeu
em menos de 10 ms. Ela só deixa de cumprir o requisito com mais de 1.000 usuários ao mesmo
tempo, que é umas 20 vezes o esperado, e mesmo depois de quebrar ela volta ao normal
sozinha quando a carga baixa. Então, pelo lado do desempenho, não tem defeito para
registrar e não é isso que segura a liberação do sistema. O que segura são os defeitos
funcionais registrados em [casos-de-teste.md](casos-de-teste.md).

Também ficou claro onde está o limite: não é o banco nem a memória, é a API usando um
núcleo só e gastando esse núcleo para conferir senha. Para a equipe de desenvolvimento a
gente sugere, nesta ordem:

1. Rodar mais de um processo da API. Hoje ela usa 1 dos 16 threads da máquina. Usando
   o cluster do próprio Node, o PM2, ou subindo mais de uma réplica do contêiner api atrás
   do Nginx, a capacidade deve crescer quase na mesma proporção.
2. Tirar o hash da senha do processo principal. Trocar o bcryptjs pelo bcrypt nativo
   (que roda em outra thread) ou pelo argon2, mantendo a mesma segurança. Assim um monte
   de gente entrando junto, como no começo do expediente, não trava as outras telas.
3. Limitar tentativas de login por segundo. Além de proteger contra ataque de força
   bruta, evita que uma onda de logins derrube o resto.
4. Deixar o painel inicial mais leve. Fazer as consultas do painel em paralelo em vez
   de uma depois da outra e guardar por alguns segundos o que muda pouco, como a lista de
   médicos.
5. Criar índices no MongoDB para as buscas mais usadas (consultas por médico e data,
   por paciente e data, notificações por usuário). Hoje o banco não é o gargalo porque tem
   pouco dado, mas com meses de uso a tabela de consultas cresce e isso vai pesar.
6. Responder mais rápido quando estiver sobrecarregada. Em vez de deixar a requisição
   esperando 30 s, devolver um 503 cedo, para a tela avisar o usuário em vez de ficar
   carregando.

Precisa mudar alguma coisa para o desempenho melhorar? Para cumprir o RNF03, não: ele já
é cumprido com muita folga. As mudanças acima são para quando a clínica crescer ou se o
sistema for usado por mais de uma unidade, e as duas primeiras são as que mais fazem
diferença.

Limitações do nosso teste: o JMeter e o MedAgenda dividiram o mesmo computador, então
uma parte da CPU foi do próprio JMeter, e o banco tinha só os dados do seed (uns 200
registros de consulta). Com uma base maior e o servidor separado os números mudam. Como
a API ficou presa em um núcleo e ainda sobravam núcleos livres na máquina, a gente acha
que o limite medido é mesmo da API e não do computador.

## 9. Repositório

A pasta `jmeter/` tem tudo o que foi usado e gerado:

| Arquivo ou pasta | O que é |
|---|---|
| `usuarios.csv` | As 8 contas usadas pelos usuários virtuais |
| `carga.jmx` | Plano do teste de carga (50 usuários, 5 min) |
| `stress.jmx` | Plano do teste de stress (12 degraus até 2.000, mais a recuperação) |
| `resultados/carga.jtl` e `resultados/stress.jtl` | Uma linha por requisição de cada teste |
| `resultados/stress-ate-800.jtl` | Primeira rodada do stress, com os degraus do guia |
| `resultados/docker-stats-stress.csv` e `docker-stats-pico.txt` | Uso de CPU e memória dos contêineres durante o stress |
| `resultados/*-console.txt` | Saída do terminal do JMeter em cada execução |
| `relatorios/carga/`, `relatorios/stress/` e `relatorios/stress-ate-800/` | Relatórios HTML (abrir o `index.html`) |
| `prints/` | Os prints usados neste arquivo |
| `README.md` | Como rodar os testes |
