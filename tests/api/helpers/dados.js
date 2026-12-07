// gera dados unicos para cada teste nao depender de outro

let contador = 0;
function sufixo() {
  contador++;
  return Date.now().toString(36) + contador;
}

function emailNovo(prefixo = 'teste') {
  return `${prefixo}.${sufixo()}@medagenda.dev`;
}

// cpf valido aleatorio (com os digitos verificadores certos)
function gerarCpf() {
  const n = [];
  for (let i = 0; i < 9; i++) n.push(Math.floor(Math.random() * 10));
  const dig = (base) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += base[i] * (base.length + 1 - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  n.push(dig(n));
  n.push(dig(n));
  const s = n.join('');
  return `${s.slice(0, 3)}.${s.slice(3, 6)}.${s.slice(6, 9)}-${s.slice(9)}`;
}

function fichaNova(extra = {}) {
  return {
    nome: 'Paciente Teste ' + sufixo(),
    cpf: gerarCpf(),
    dataNascimento: '1990-05-10',
    telefone: '(83) 99999-1234',
    ...extra,
  };
}

function contaNova(perfil, extra = {}) {
  return {
    nome: 'Teste ' + sufixo(),
    email: emailNovo(perfil.toLowerCase()),
    telefone: '(83) 99999-0000',
    senha: 'Teste1234',
    perfil,
    ...extra,
  };
}

module.exports = { sufixo, emailNovo, gerarCpf, fichaNova, contaNova };
