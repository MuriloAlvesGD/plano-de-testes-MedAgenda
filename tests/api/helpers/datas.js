// as consultas do seed dependem do dia em que ele roda, entao as datas
// dos testes sao calculadas na hora (horario de Brasilia, UTC-3)

const UM_DIA = 24 * 60 * 60 * 1000;

function agoraBrasilia() {
  return new Date(Date.now() - 3 * 60 * 60 * 1000);
}

function formatar(dataUtc) {
  return dataUtc.toISOString().slice(0, 10);
}

// diaSemana: 0 = domingo ... 6 = sabado. Sempre a partir de amanha.
function proximoDia(diaSemana) {
  const d = agoraBrasilia();
  d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() !== diaSemana) d.setUTCDate(d.getUTCDate() + 1);
  return formatar(d);
}

// "AAAA-MM-DD" + "HH:MM" -> ISO com fuso de Brasilia
function horario(data, hora) {
  return `${data}T${hora}:00-03:00`;
}

function hoje() {
  return formatar(agoraBrasilia());
}

function diasAtras(n) {
  return formatar(new Date(agoraBrasilia().getTime() - n * UM_DIA));
}

// ultimo dia de semana (seg a sex) antes de hoje
function diaUtilAnterior() {
  const d = agoraBrasilia();
  do {
    d.setUTCDate(d.getUTCDate() - 1);
  } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return formatar(d);
}

const SEG = 1, TER = 2, QUA = 3, QUI = 4, SEX = 5;

module.exports = { proximoDia, horario, hoje, diasAtras, diaUtilAnterior, SEG, TER, QUA, QUI, SEX };
