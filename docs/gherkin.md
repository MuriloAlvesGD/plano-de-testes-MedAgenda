# Cenários Gherkin - MedAgenda

Três regras de negócio escritas em Gherkin (português). A RN10 virou `.feature`
executável no Cucumber (`tests/bdd`), como previsto no plano de testes. A RN18 e a RN09
ficaram só na documentação e são cobertas pelos testes de API (CT-051, CT-052 e CT-027).
As datas usam "N dias atrás" e "próxima terça" para o cenário funcionar em qualquer dia.

## RN10 - Retorno gratuito em até 30 dias

Cenário automatizado no Cucumber. O texto abaixo é o mesmo de
`tests/bdd/features/retorno-gratuito.feature` (job `bdd` do CI).

```gherkin
# language: pt
Funcionalidade: Retorno gratuito em até 30 dias (RN10)
  Como recepção da clínica
  Quero agendar retornos sem cobrança só quando a regra permite
  Para não cobrar indevidamente nem dar gratuidade errada

  Contexto:
    Dado que estou logado como "joana.lima@medagenda.dev"
    E que a clínica tem os médicos A e B atendendo todos os dias por R$ 200,00
    E que o paciente tem uma ficha nova

  Esquema do Cenário: Retorno conforme a consulta anterior
    Dado que o paciente tem uma consulta "<situacao>" hoje com o médico A
    Quando eu agendo um "RETORNO" com o médico <medico_retorno> para <dias> dias depois dessa consulta
    Então a API responde <status>
    E o valor da consulta é "<valor>"

    Exemplos:
      | situacao  | medico_retorno | dias | status | valor   |
      | REALIZADA | A              | 29   | 201    | R$ 0,00 |
      | REALIZADA | A              | 30   | 201    | R$ 0,00 |
      | REALIZADA | A              | 31   | 422    | -       |
      | REALIZADA | B              | 10   | 422    | -       |

    # consulta cancelada ainda libera o retorno gratis (issue #28)
    @defeito @DEF-014
    Exemplos: consulta anterior cancelada
      | situacao  | medico_retorno | dias | status | valor   |
      | CANCELADA | A              | 10   | 422    | -       |

  Cenário: Retorno de paciente sem nenhuma consulta realizada
    Quando eu agendo um "RETORNO" com o médico B para 10 dias depois de hoje
    Então a API responde 422
    E nenhuma consulta nova aparece na agenda do médico B

  Cenário: Primeira consulta cobra o valor do médico
    Quando eu agendo uma "PRIMEIRA" consulta com o médico A para 5 dias depois de hoje
    Então a API responde 201
    E o valor da consulta é "R$ 200,00"
```

Mudanças em relação ao rascunho da E1:

- Em vez do Roberto Farias e da Dra. Helena (dados do seed), cada execução cria uma ficha
  nova e dois médicos (A e B) que atendem todos os dias. Assim o cenário não depende do
  dia em que roda nem de outro teste.
- A consulta anterior é criada "hoje" e o retorno é marcado N dias depois dela, o que dá o
  mesmo valor limite (29, 30 e 31 dias) sem precisar de consulta no passado.
- O exemplo da consulta cancelada falhou (a API aceitou com R$ 0,00). Ficou num bloco
  separado com `@defeito @DEF-014`, que roda no passo "Defeitos conhecidos" do CI.

Resultado da execução: 6 cenários passaram e 1 falhou (DEF-014, comentado na issue #28).

## RN18 - Urgência no assistente virtual

```gherkin
# language: pt
Funcionalidade: Orientação de urgência no assistente virtual (RN18)
  Como paciente
  Quero ser orientado a ligar para o SAMU quando relato um sinal de urgência
  Para não perder tempo agendando consulta numa emergência

  Contexto:
    Dado que estou logado como "ana.souza@email.dev"

  Esquema do Cenário: Sinal de urgência em qualquer grafia
    Quando eu envio a mensagem "<mensagem>" para o assistente
    Então a resposta contém "SAMU (192)"

    Exemplos:
      | mensagem               |
      | estou com dor no peito |
      | ESTOU COM DOR NO PEITO |
      | Dor No Peito           |
      | falta de ar            |
      | FALTA DE AR            |
      | desmaio                |
      | Desmaiei agora         |
      | sangramento            |
      | SANGRAMENTO            |
      | convulsao              |
      | CONVULSÃO              |

  Cenário: Pergunta sobre remédio não recebe sugestão
    Quando eu envio a mensagem "posso tomar dipirona?" para o assistente
    Então a resposta não indica nenhum medicamento
    E a resposta orienta a agendar uma consulta

  Cenário: Próxima consulta é a ativa mais próxima
    Dado que tenho consultas ativas em datas diferentes
    Quando eu envio a mensagem "qual minha próxima consulta?" para o assistente
    Então a resposta traz a data e o médico da consulta ativa mais próxima
```

## RN09 - Limite de 3 consultas futuras ativas

```gherkin
# language: pt
Funcionalidade: Limite de consultas futuras por paciente (RN09)
  Como clínica
  Quero que cada paciente tenha no máximo 3 consultas futuras ativas
  Para não travar a agenda dos médicos

  Contexto:
    Dado que os dados iniciais foram restaurados
    E que a paciente "Ana Beatriz Souza" tem 3 consultas futuras ativas

  Cenário: Recepção tenta agendar a quarta consulta
    Dado que estou logado como "joana.lima@medagenda.dev"
    Quando eu agendo uma consulta da paciente "Ana Beatriz Souza" com "Dra. Helena Costa" na próxima quarta às "09:00"
    Então a API responde 422
    E a paciente continua com 3 consultas futuras ativas

  Cenário: Paciente tenta agendar a quarta consulta pelo portal
    Dado que estou logado como "ana.souza@email.dev"
    Quando eu agendo uma consulta com "Dra. Helena Costa" na próxima quarta às "09:30"
    Então a API responde 422

  Cenário: Depois de cancelar uma, a paciente volta a poder agendar
    Dado que estou logado como "ana.souza@email.dev"
    E que eu cancelo uma das minhas consultas futuras com o motivo "imprevisto"
    Quando eu agendo uma consulta com "Dra. Helena Costa" na próxima quarta às "09:30"
    Então a API responde 201
```
