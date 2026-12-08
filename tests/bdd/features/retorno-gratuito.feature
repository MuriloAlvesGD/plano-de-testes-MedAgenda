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
