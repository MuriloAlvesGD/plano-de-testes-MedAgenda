# Testes de carga e stress com o JMeter

Testes de desempenho da API do MedAgenda. A análise completa e os prints estão em
[docs/jmeter.md](../docs/jmeter.md). Aqui fica só o que precisa para rodar.

## O que precisa ter instalado

| Programa | Versão usada |
|---|---|
| Java (Eclipse Temurin) | 21 LTS |
| Apache JMeter | 5.6.3, extraído em `C:\ferramentas\apache-jmeter-5.6.3` |
| Docker Desktop | 29.10.1 |

## Antes de cada execução

Na raiz do repositório, com o MedAgenda no ar:

```
docker compose up --build -d
docker compose exec api npm run seed
```

Os comandos abaixo são rodados de dentro desta pasta (`jmeter/`), porque os planos
procuram o `usuarios.csv` na mesma pasta do `.jmx`.

## Teste de carga (50 usuários, 5 minutos)

```
C:\ferramentas\apache-jmeter-5.6.3\bin\jmeter.bat -n -t carga.jmx -l resultados\carga.jtl -f -e -o relatorios\carga -Jjmeter.reportgenerator.overall_granularity=5000
```

## Teste de stress (degraus até 2.000 usuários, 27 minutos)

Deixem outro terminal aberto com `docker stats` durante o teste. Para 2.000 usuários
virtuais o JMeter precisa de mais memória que o padrão:

```
$env:HEAP = "-Xms1g -Xmx4g -XX:MaxMetaspaceSize=256m"
C:\ferramentas\apache-jmeter-5.6.3\bin\jmeter.bat -n -t stress.jmx -l resultados\stress.jtl -f -e -o relatorios\stress -Jjmeter.reportgenerator.overall_granularity=10000
```

## Onde ver o resultado

Abrir no navegador `relatorios/carga/index.html` ou `relatorios/stress/index.html`. A
tabela Statistics mostra o p95 e o Error % de cada requisição. O RNF03 olha as linhas
"05 Horários livres (RNF03)" e "06 Agenda do dia (RNF03)": p95 abaixo de 800 ms e erro
abaixo de 1%.

## Conteúdo da pasta

| Arquivo ou pasta | O que é |
|---|---|
| `usuarios.csv` | 8 contas do seed usadas pelos usuários virtuais |
| `carga.jmx` | Plano do teste de carga |
| `stress.jmx` | Plano do teste de stress |
| `resultados/` | Arquivos `.jtl`, saída do terminal e o `docker stats` do stress |
| `relatorios/` | Relatórios HTML gerados pelo JMeter |
| `prints/` | Prints usados em `docs/jmeter.md` |

Resultados da execução de 09/12/2026: com 50 usuários o p95 foi 6 ms nos horários livres e
7 ms na agenda do dia, sem erros. No stress a API cumpriu o RNF03 até 1.000 usuários,
quebrou em 1.400 e se recuperou sozinha quando a carga voltou para 50.
