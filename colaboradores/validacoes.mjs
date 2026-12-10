// Validações puras da demonstração. Nenhuma autorização real é concedida aqui.
import { validarRecorrencia } from './recorrencia.mjs?v=1';

export const FINALIDADES = ['setor', 'usuario', 'consulta', 'motorista', 'ajudante', 'separacao'];

export function normalizarChapa(valor) {
  const chapa = String(valor ?? '')
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9]{1,40}$/.test(chapa)) throw Error('Informe uma chapa válida.');
  return chapa;
}

export function localizarPessoa(pessoas, valor) {
  const chapa = normalizarChapa(valor);
  const resultados = pessoas.filter((p) => normalizarChapa(p.chapa) === chapa);
  if (resultados.length > 1) throw Error('Chapa duplicada: revise o cadastro.');
  return resultados[0] ?? null;
}

export function possuiFinalidade(pessoa) {
  return FINALIDADES.some((k) => pessoa[k] === true);
}

export function possuiAtuacaoPortal(pessoa) {
  return FINALIDADES.filter((k) => k !== 'setor').some((k) => pessoa[k] === true);
}

export function validarSituacao(pessoa) {
  if (pessoa.ativo && !possuiFinalidade(pessoa)) {
    throw Error(
      'Uma pessoa ativa precisa ter pelo menos uma finalidade. Habilite uma atuação ou inative o cadastro.'
    );
  }
  return pessoa;
}

function dadosCadastrais(pessoas, dados, lojas, id, perfis = []) {
  const chapa = normalizarChapa(dados.chapa);
  const outra = localizarPessoa(pessoas, chapa);
  if (outra && outra.id !== id) throw Error('Pessoa já cadastrada.');
  const nome = String(dados.nome ?? '').trim();
  const funcao = String(dados.funcao ?? '').trim();
  const cpf = String(dados.cpf ?? '').replace(/\D/g, '');
  const telefone = String(dados.telefone ?? '').replace(/\D/g, '');
  if (!nome || nome.length > 160 || !funcao || funcao.length > 120)
    throw Error('Confira nome e cargo profissional.');
  if (!/^\d{11}$/.test(cpf)) throw Error('Informe um CPF fictício de 11 dígitos para o teste.');
  if (pessoas.some((p) => p.id !== id && p.cpf && p.cpf === cpf))
    throw Error('CPF já cadastrado. Confira a identidade existente.');
  if (telefone && !/^\d{10,11}$/.test(telefone)) throw Error('Confira o telefone.');
  const loja = String(dados.loja ?? '');
  const ids = new Set(lojas.map((l) => l.id));
  if (!ids.has(loja)) throw Error('Selecione uma loja cadastrada.');
  const lojasAdicionais = [...new Set(dados.lojasAdicionais || [])].filter((l) => l !== loja);
  if (lojasAdicionais.some((l) => !ids.has(l))) throw Error('Loja adicional inválida.');
  const finalidades = Object.fromEntries(FINALIDADES.map((k) => [k, dados[k] === true]));
  const nomeExibicao = String(dados.nomeExibicao ?? '').trim();
  const login = String(dados.login ?? '').trim();
  if (finalidades.usuario && (!nomeExibicao || !login))
    throw Error('Informe nome de exibição e usuário de acesso fictícios.');
  const perfilId = finalidades.usuario ? String(dados.perfilId ?? '') : '';
  if (perfilId && !perfis.some((p) => p.id === perfilId))
    throw Error('Perfil indisponível no catálogo.');
  const tarifa = (k, habilitado) => {
    if (!habilitado) return '';
    const v = String(dados[k] ?? '')
      .trim()
      .replace(',', '.');
    if (!/^\d{1,5}(\.\d{1,2})?$/.test(v) || Number(v) <= 0 || Number(v) > 10000)
      throw Error('Informe uma tarifa válida para a atuação habilitada.');
    return Number(v).toFixed(2);
  };
  return validarSituacao({
    chapa,
    nome,
    funcao,
    cpf,
    telefone,
    loja,
    lojasAdicionais,
    ...finalidades,
    ativo: dados.ativo === true,
    nomeExibicao,
    login,
    perfilId,
    tarifaMotorista: tarifa('tarifaMotorista', finalidades.motorista),
    tarifaAjudante: tarifa('tarifaAjudante', finalidades.ajudante),
  });
}

export function criarColaborador(pessoas, dados, lojas, perfis = []) {
  const cadastro = dadosCadastrais(pessoas, dados, lojas, undefined, perfis);
  return {
    id: Math.max(0, ...pessoas.map((p) => p.id)) + 1,
    ...cadastro,
    ...validarJornada(dados),
  };
}

export function salvarCadastro(pessoas, pessoa, dados, lojas, perfis = []) {
  const cadastro = dadosCadastrais(pessoas, dados, lojas, pessoa.id, perfis);
  return { ...pessoa, ...cadastro, ...validarJornada(dados) };
}

export function alterarSituacao(pessoa, ativo) {
  return validarSituacao({ ...pessoa, ativo: ativo === true });
}

function validarJornada(dados) {
  const horarios = ['entrada', 'almoco', 'retorno', 'saida'];
  const jornada = Object.fromEntries(horarios.map((c) => [c, String(dados[c] ?? '')]));
  const { entrada, almoco, retorno, saida } = jornada;
  if (horarios.some((c) => jornada[c] && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(jornada[c]))) {
    throw Error('Horário inválido.');
  }
  if (
    horarios.some((c) => jornada[c]) &&
    (!entrada ||
      !saida ||
      entrada >= saida ||
      Boolean(almoco) !== Boolean(retorno) ||
      (almoco && !(entrada <= almoco && almoco < retorno && retorno <= saida)))
  ) {
    throw Error('Confira a sequência dos horários da jornada diurna.');
  }
  return jornada;
}

// A mesma validação usada na gravação protege os indicadores da jornada.
export function calcularJornada(dados) {
  const j = validarJornada(dados);
  if (!j.entrada || !j.saida) return null;
  const minutos = (hora) => {
    const [h, m] = hora.split(':').map(Number);
    return h * 60 + m;
  };
  const total = minutos(j.saida) - minutos(j.entrada);
  const intervalo = j.almoco ? minutos(j.retorno) - minutos(j.almoco) : 0;
  return { total, intervalo, liquida: total - intervalo };
}

export function formatarDuracaoJornada(minutos) {
  return (
    String(Math.floor(minutos / 60)).padStart(2, '0') + 'h' + String(minutos % 60).padStart(2, '0')
  );
}

export function atualizarFicha(pessoa, dados) {
  const funcao = String(dados.funcao ?? '').trim();
  if (!funcao) throw Error('Informe a função.');
  return validarSituacao({
    ...pessoa,
    funcao,
    ...validarJornada(dados),
    setor: dados.setor === true,
  });
}

export const TIPOS_EVENTO = [
  'Reunião',
  'Alinhamento',
  'Treinamento',
  'Feedback',
  'Reconhecimento',
  'Compromisso',
  'Demanda',
  'Acompanhamento',
];
export const TIPOS_OCORRENCIA = [
  'Falta justificada',
  'Falta injustificada',
  'Atraso',
  'Advertência verbal',
  'Advertência escrita',
  'Atestado',
  'Suspensão',
  'Outro',
];

export const GRUPOS_REGISTRO = [
  {
    id: 'eventos',
    nome: 'Eventos e compromissos',
    tipos: ['Reunião', 'Alinhamento', 'Compromisso', 'Demanda'],
  },
  {
    id: 'desenvolvimento',
    nome: 'Desenvolvimento e acompanhamento',
    tipos: ['Treinamento', 'Feedback', 'Reconhecimento', 'Acompanhamento'],
  },
  {
    id: 'frequencia',
    nome: 'Frequência e afastamento',
    tipos: ['Falta justificada', 'Falta injustificada', 'Atraso', 'Atestado'],
  },
  {
    id: 'disciplinar',
    nome: 'Medidas disciplinares',
    tipos: ['Advertência verbal', 'Advertência escrita', 'Suspensão'],
  },
  { id: 'descanso', nome: 'Férias e folgas', tipos: ['Férias', 'Folga'] },
  { id: 'outros', nome: 'Outros registros', tipos: ['Outro'] },
];

export function gruposRegistro(tipos) {
  return GRUPOS_REGISTRO.map((g) => ({
    ...g,
    tipos: g.tipos.filter((t) => tipos.includes(t)),
  })).filter((g) => g.tipos.length);
}

export function validarRegistro(pessoas, dados) {
  const pessoa = pessoas.find((p) => p.id === Number(dados.id));
  if (!pessoa?.setor || !pessoa.ativo) throw Error('Colaborador não habilitado para registro.');
  const tipos = [...TIPOS_OCORRENCIA, ...TIPOS_EVENTO, 'Férias', 'Folga'];
  if (!tipos.includes(dados.tipo)) throw Error('Tipo de registro inválido.');
  const dataValida = (v) =>
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    !Number.isNaN(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v;
  const data = String(dados.data ?? ''),
    fim = String(dados.fim ?? '');
  if (!dataValida(data) || (fim && (!dataValida(fim) || fim < data)))
    throw Error('Confira as datas.');
  const obs = String(dados.obs ?? '').trim();
  if (obs.length > 500) throw Error('Observação muito extensa.');
  const registro = { id: pessoa.id, tipo: dados.tipo, data, fim, obs };
  if (TIPOS_EVENTO.includes(dados.tipo)) {
    const titulo = String(dados.titulo ?? '').trim();
    const inicioHora = String(dados.inicioHora ?? '');
    const fimHora = String(dados.fimHora ?? '');
    const horaValida = (v) => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
    if (!titulo || titulo.length > 120) throw Error('Informe um título de até 120 caracteres.');
    if (
      Boolean(inicioHora) !== Boolean(fimHora) ||
      (inicioHora &&
        (!horaValida(inicioHora) ||
          !horaValida(fimHora) ||
          ((fim || data) === data && fimHora <= inicioHora)))
    )
      throw Error('Confira os horários do evento.');
    const compartilharAgenda =
      dados.compartilharAgenda === true && !['Feedback', 'Acompanhamento'].includes(dados.tipo);
    const recorrencia = compartilharAgenda
      ? validarRecorrencia(dados, data)
      : { frequencia: 'unica', repetirAte: '' };
    Object.assign(registro, { titulo, inicioHora, fimHora, compartilharAgenda, ...recorrencia });
  }
  return registro;
}

// Datas funcionais são datas civis, sem conversão de fuso horário.
export function formatarDataFuncional(valor) {
  const data = String(valor ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(data) ? data.split('-').reverse().join('/') : '—';
}

export function categoriaRegistro(tipo) {
  if (['Falta justificada', 'Falta injustificada', 'Atraso'].includes(tipo)) return 'frequencia';
  if (['Advertência verbal', 'Advertência escrita', 'Suspensão'].includes(tipo))
    return 'disciplinar';
  if (tipo === 'Atestado') return 'afastamento';
  if (['Férias', 'Folga'].includes(tipo)) return 'descanso';
  if (TIPOS_EVENTO.includes(tipo)) return 'evento';
  return 'outro';
}

export function ordenarHistorico(registros, pessoaId) {
  return registros
    .filter((r) => r.id === pessoaId)
    .sort(
      (a, b) =>
        b.data.localeCompare(a.data) ||
        String(b.criadoEm ?? '').localeCompare(String(a.criadoEm ?? ''))
    );
}
