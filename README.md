# Plano de Testes e Validação — Sistema MedAgenda

O objetivo deste projeto é realizar a verificação e validação completa (**modelo caixa-preta**) do sistema de agendamento e atendimento médico **MedAgenda**, avaliando sua conformidade com os Requisitos Funcionais (`RF01`–`RF15`), Regras de Negócio (`RN01`–`RN19`), Matriz de Permissões por Perfil e Requisitos Não Funcionais (`RNF01`–`RNF07`) antes de sua liberação para uso real na clínica.

> **Premissa do Projeto:** O código-fonte original da aplicação (`api/` e `web/`) é testado exatamente como foi entregue, sem qualquer alteração ou instrumentação. Todos os artefatos de automação, cenários, planos de carga/stress e documentação residem exclusivamente em `tests/`, `jmeter/` e `docs/`.

---

## Equipe e Responsabilidades

| Integrante | Frentes Técnicas de Atuação |
| :--- | :--- |
| **Murilo dos Santos Alves** | Coordenação técnica, estruturação do repositório/CI (GitHub Actions), automação de API REST (`tests/api`), segurança/LGPD (`RNF02`), permissões via API e validação textual de PDFs (`RN14`/`RN17`). |
| **Yuri Diego Almeida Silva Dos Santos** | Automação End-to-End (`tests/e2e` com Playwright), jornadas por perfil na interface web, compatibilidade de navegadores e viewports (`RNF05` — Chromium e Brave em `1280 px` e `390 px`), idempotência (`RNF06`) e usabilidade (`RNF07`). |
| **Silas Miguel Sarmento Araujo** | Cenários BDD em Gherkin (`tests/bdd`), testes exploratórios guiados por *charters* (`RN16`–`RN18`), testes de carga e stress (`jmeter/` com Apache JMeter 5.6.3 e `tests/carga` com k6 — `RNF03`), auditoria de acessibilidade (`tests/a11y` com axe-core — `RNF04`), triagem de *issues* e relatório final. |

---

## Arquitetura do Sistema Sob Teste (MedAgenda)

A aplicação é executada localmente por meio de 3 contêineres orquestrados via **Docker Compose** (configurados no fuso horário `America/Sao_Paulo` / UTC-3):

| Camada | Tecnologias | Endereço Local |
| :--- | :--- | :--- |
| **Interface Web (Frontend)** | React 18 + Vite, servida via Nginx | `http://localhost:8080` |
| **API REST (Backend)** | Node.js 20 + Express + Mongoose, JWT, PDFs via `pdfkit` | `http://localhost:3000/api` |
| **Banco de Dados** | MongoDB 7 (banco `medagenda`) | `mongodb://localhost:27017/medagenda` |

---

## Estrutura do Repositório

```text
.
├── docs/                        # Documentação completa dos testes (Entrega 2)
│   ├── README.md                # Índice da documentação e diagramas
│   ├── relatorio-final.md       # Resumo executivo, automação, defeitos e parecer de validação
│   ├── casos-de-teste.md        # 55 casos de teste, 4 técnicas obrigatórias e resultados
│   ├── rastreabilidade.md       # Matriz completa (RF, RN, RNF, permissões e riscos) + % cobertura
│   ├── exploratorios.md         # Sessões exploratórias com charter, achados e dúvidas
│   ├── gherkin.md               # Especificações BDD em Gherkin (RN10, RN18 e RN09)
│   ├── checklist-manual.md      # Execução manual (teclado, compatibilidade, datas e duplo clique)
│   ├── jmeter.md                # Relatório completo de carga e stress no JMeter
│   ├── diagramas/               # Diagrama de estados da consulta (RN11) e diagrama do ambiente
│   └── evidencias/              # Prints das execuções manuais (Chromium e Brave) e logs
├── jmeter/                      # Entregáveis oficiais de desempenho (Parte D - JMeter 5.6.3)
│   ├── README.md                # Guia rápido de execução dos planos do JMeter
│   ├── usuarios.csv             # 8 contas ativas do seed usadas nos testes
│   ├── carga.jmx                # Plano do teste de carga (50 usuários, 5 min)
│   ├── stress.jmx               # Plano do teste de stress em degraus (50 a 2.000 usuários)
│   ├── resultados/              # Arquivos brutos .jtl, logs de console e docker stats
│   ├── relatorios/              # Relatórios HTML gerados pelo JMeter (carga/ e stress/)
│   └── prints/                  # Capturas de tela dos planos, tabelas e gráficos
├── tests/                       # Suítes automatizadas executadas no CI
│   ├── api/                     # API REST, regras RN01–RN19, permissões e PDFs (Jest + Supertest)
│   ├── e2e/                     # 5 fluxos E2E com Page Objects (Playwright)
│   ├── bdd/                     # Cenários executáveis em Gherkin (Cucumber.js)
│   ├── a11y/                    # Auditoria WCAG 2.1 A/AA (@axe-core/playwright)
│   └── carga/                   # Script k6 (50 usuários no CI; entrega oficial de carga/stress em jmeter/)
├── .github/workflows/           # Pipeline de Integração Contínua (GitHub Actions)
└── README.md                    # Documentação principal do repositório
```

Consulte o índice detalhado da documentação em [docs/README.md](docs/README.md).

---

## Como Executar os Testes

### 1. Subir o MedAgenda e restaurar os dados iniciais

Na raiz do repositório:

```bash
docker compose up --build -d
docker compose exec api npm run seed
```

### 2. Executar as suítes automatizadas (`tests/`)

```bash
# API (regressão e defeitos conhecidos)
cd tests/api && npm ci && npm run test:ci
cd tests/api && npm run test:defeitos

# E2E (Playwright)
cd tests/e2e && npm ci && npx playwright install chromium && npm run test:ci

# BDD (Cucumber.js)
cd tests/bdd && npm ci && npm run test:ci

# Acessibilidade (axe-core) — rode o seed antes
cd tests/a11y && npm ci && npm run test:ci

# Carga no CI (k6 — opcional; rode o seed antes)
docker run --rm --network host -v "$PWD/tests/carga:/carga" grafana/k6 run /carga/carga.js
```

### 3. Executar os testes de carga e stress no Apache JMeter (`jmeter/`)

Com **Java 21** e **Apache JMeter 5.6.3** instalados, restaure o banco (`docker compose exec api npm run seed`) antes de cada rodada e execute os comandos a partir da pasta `jmeter/` (mais detalhes em [jmeter/README.md](jmeter/README.md)):

```powershell
# Teste de carga (50 usuários, 5 minutos)
C:\ferramentas\apache-jmeter-5.6.3\bin\jmeter.bat -n -t carga.jmx -l resultados\carga.jtl -f -e -o relatorios\carga -Jjmeter.reportgenerator.overall_granularity=5000

# Teste de stress em degraus (50 a 2.000 usuários + recuperação)
$env:HEAP="-Xms1g -Xmx4g"
C:\ferramentas\apache-jmeter-5.6.3\bin\jmeter.bat -n -t stress.jmx -l resultados\stress.jtl -f -e -o relatorios\stress -Jjmeter.reportgenerator.overall_granularity=10000
```
