// Regras puras da demonstração. A autorização real será aplicada no servidor.
export function normalizarChapa(valor) {
  const chapa = String(valor ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{1,40}$/.test(chapa)) throw Error('Informe uma chapa válida.');
  return chapa;
}

export function localizarPessoa(pessoas, valor) {
  const chapa = normalizarChapa(valor);
  const resultados = pessoas.filter(p => normalizarChapa(p.chapa) === chapa);
  if (resultados.length > 1) throw Error('Chapa duplicada: revise o cadastro.');
  return resultados[0] ?? null;
}

export function criarColaborador(pessoas, dados) {
  const chapa = normalizarChapa(dados.chapa);
  if (localizarPessoa(pessoas, chapa)) throw Error('Pessoa já cadastrada.');
  const campos = ['nome', 'loja', 'funcao'];
  const valores = Object.fromEntries(campos.map(c => [c, String(dados[c] ?? '').trim()]));
  if (campos.some(c => !valores[c])) throw Error('Preencha nome, loja e função.');
  return {
    id: Math.max(0, ...pessoas.map(p => p.id)) + 1,
    chapa, ...valores, setor: true, motorista: false, usuario: false,
    separacao: false, ativo: true
  };
}

export function atualizarFicha(pessoa, dados) {
  const funcao = String(dados.funcao ?? '').trim();
  if (!funcao) throw Error('Informe a função.');
  const horarios = ['entrada', 'almoco', 'retorno', 'saida'];
  const jornada = Object.fromEntries(horarios.map(c => [c, String(dados[c] ?? '')]));
  const { entrada, almoco, retorno, saida } = jornada;
  if (horarios.some(c => jornada[c] && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(jornada[c]))) {
    throw Error('Horário inválido.');
  }
  if (horarios.some(c => jornada[c]) &&
      (!entrada || !saida || entrada >= saida || Boolean(almoco) !== Boolean(retorno) ||
       (almoco && !(entrada <= almoco && almoco < retorno && retorno <= saida)))) {
    throw Error('Confira a sequência dos horários da jornada diurna.');
  }
  return { ...pessoa, funcao, ...jornada, setor: dados.setor === true };
}

export function validarRegistro(pessoas, dados) {
  const pessoa = pessoas.find(p => p.id === Number(dados.id));
  if (!pessoa?.setor || !pessoa.ativo) throw Error('Colaborador não habilitado para registro.');
  const tipos = ['Falta justificada', 'Falta injustificada', 'Atraso', 'Advertência verbal',
    'Advertência escrita', 'Atestado', 'Suspensão', 'Férias', 'Folga', 'Outro'];
  if (!tipos.includes(dados.tipo)) throw Error('Tipo de registro inválido.');
  const dataValida = v => /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
  const data = String(dados.data ?? ''), fim = String(dados.fim ?? '');
  if (!dataValida(data) || (fim && (!dataValida(fim) || fim < data))) throw Error('Confira as datas.');
  const obs = String(dados.obs ?? '').trim();
  if (obs.length > 500) throw Error('Observação muito extensa.');
  return { id: pessoa.id, tipo: dados.tipo, data, fim, obs };
}
