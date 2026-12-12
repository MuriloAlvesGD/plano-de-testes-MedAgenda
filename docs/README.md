# Documentação dos testes do MedAgenda

| Arquivo | O que tem |
|---|---|
| [relatorio-final.md](relatorio-final.md) | Resumo da execução, automação, resultados, defeitos, testes não funcionais e parecer de validação |
| [casos-de-teste.md](casos-de-teste.md) | Os 55 casos de teste, as técnicas usadas (com o diagrama de estados da RN11) e o resultado de cada um |
| [rastreabilidade.md](rastreabilidade.md) | Cada RF, RN, RNF, linha da matriz de permissões e risco ligado aos casos e aos defeitos |
| [exploratorios.md](exploratorios.md) | Sessões de teste exploratório com charter, anotações, achados e dúvidas |
| [gherkin.md](gherkin.md) | Cenários em Gherkin da RN10, RN18 e RN09 |
| [checklist-manual.md](checklist-manual.md) | Execução manual do CT-055 (teclado, compatibilidade, datas, perfil e duplo clique), com os prints |
| [jmeter.md](jmeter.md) | Testes de carga e stress da API com o Apache JMeter |

## Pastas

| Pasta | O que tem |
|---|---|
| [diagramas/](diagramas/) | Diagramas obrigatórios do plano (Arquitetura, Casos de Uso/Fluxo e Modelo de Dados em `.excalidraw` e `.png`), diagrama de estados da consulta (`RN11`) e diagrama do ambiente e das frentes de teste |
| [evidencias/](evidencias/) | Prints da execução manual no Chromium (08/12/2026) e no Brave (12/12/2026), log da rodada no Brave e logs completos das sessões exploratórias (`exploratorio-se01.log` e `exploratorio-se02.log`) |
| [../jmeter/](../jmeter/) | Planos `.jmx`, resultados `.jtl`, relatórios HTML e prints do JMeter |

![Ambiente e frentes de teste](diagramas/diagrama-ambiente-testes.png)
