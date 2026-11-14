# Plano de Testes e Validação — Sistema MedAgenda

O objetivo deste projeto é realizar a verificação e validação completa (**modelo caixa-preta**) do sistema de agendamento e atendimento médico **MedAgenda**, avaliando sua conformidade com os Requisitos Funcionais (`RF01`–`RF15`), Regras de Negócio (`RN01`–`RN19`), Matriz de Permissões por Perfil e Requisitos Não Funcionais (`RNF01`–`RNF07`) antes de sua liberação para uso real na clínica.

> **Premissa do Projeto:** O código-fonte original da aplicação (`api/` e `web/`) é testado exatamente como foi entregue, sem qualquer alteração ou instrumentação. Todos os artefatos de automação, cenários e relatórios residem exclusivamente no diretório `tests/` e na documentação deste repositório.

---

## Equipe e Responsabilidades

| Integrante | Frentes Técnicas de Atuação |
| :--- | :--- |
| **Murilo dos Santos Alves** | Coordenação técnica, estruturação do repositório/CI (GitHub Actions), automação de API REST (`tests/api`), segurança/LGPD (`RNF02`), permissões via API e validação textual de PDFs (`RN14`/`RN17`). |
| **Yuri Diego Almeida Silva Dos Santos** | Automação End-to-End (`tests/e2e` com Playwright), jornadas por perfil na interface web, compatibilidade de navegadores e viewports (`RNF05` — Chrome/Firefox em `1280 px` e `390 px`), idempotência (`RNF06`) e usabilidade (`RNF07`). |
| **Silas Miguel Sarmento Araujo** | Cenários BDD em Gherkin (`tests/bdd`), testes exploratórios guiados por *charters* (`RN16`–`RN18`), testes de carga (`tests/carga` com k6 — `RNF03`), auditoria de acessibilidade (`tests/a11y` com axe-core — `RNF04`), triagem de *issues* e relatório final. |

---

## Arquitetura do Sistema Sob Teste (MedAgenda)

A aplicação é executada localmente por meio de 3 contêineres orquestrados via **Docker Compose** (configurados no fuso horário `America/Sao_Paulo` / UTC-3):

| Camada | Tecnologias | Endereço Local |
| :--- | :--- | :--- |
| **Interface Web (Frontend)** | React 18 + Vite, servida via Nginx | `http://localhost:8080` |
| **API REST (Backend)** | Node.js 20 + Express + Mongoose, JWT, PDFs via `pdfkit` | `http://localhost:3000/api` |
| **Banco de Dados** | MongoDB 7 (banco `medagenda`) | `mongodb://localhost:27017/medagenda` |

---

## Estrutura Planejada do Repositório

```text
.
├── docs/                        # Plano de Testes, Casos de Teste, Matriz de Rastreabilidade e Relatório Final
│   ├── plano-de-testes.md       # Documento elaborado conforme ISO/IEC/IEEE 29119-3 (Entrega 1)
│   └── ...
├── tests/                       # Suítes de testes isoladas do código-fonte da aplicação
│   ├── api/                     # Testes de integração, contratos HTTP, regras RN01–RN19 e validação de PDFs (Jest + Supertest + pdf-parse)
│   ├── e2e/                     # Testes ponta a ponta, responsividade e duplo clique na UI (Playwright)
│   ├── bdd/                     # Especificações executáveis em Gherkin / Português (Cucumber.js)
│   ├── carga/                   # Testes de desempenho e concorrência com 50 usuários simultâneos (Grafana k6)
│   └── a11y/                    # Auditoria automatizada WCAG 2.1 Nível AA (@axe-core/playwright)
├── .github/workflows/           # Pipeline de Integração Contínua (GitHub Actions)
└── README.md                    # Documentação principal do repositório