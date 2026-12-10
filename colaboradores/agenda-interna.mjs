// Projeção de registros existentes, sem persistência, rede ou dados sensíveis.
import { TIPOS_EVENTO } from './validacoes.mjs?v=11';
import { ocorrenciasNoPeriodo, resumoRecorrencia } from './recorrencia.mjs?v=1';

export function dataLocal(agora = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora);
  const campos = Object.fromEntries(partes.map((p) => [p.type, p.value]));
  return [campos.year, campos.month, campos.day].join('-');
}

export function intervaloInicial(agora = new Date()) {
  const inicio = dataLocal(agora);
  const ultimo = new Date(inicio + 'T00:00:00Z');
  ultimo.setUTCDate(ultimo.getUTCDate() + 29);
  return { inicio, fim: ultimo.toISOString().slice(0, 10) };
}

export function montarAgenda(registros, pessoas, filtros, lojasPermitidas) {
  const { inicio, fim, loja = '', tipo = '' } = filtros;
  const dataValida = (v) =>
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v;
  if (!dataValida(inicio) || !dataValida(fim) || fim < inicio)
    throw Error('Confira o período da agenda.');
  if (Date.parse(fim) - Date.parse(inicio) > 366 * 86400000)
    throw Error('Selecione um período de até 367 dias.');
  const permitidas = new Set(lojasPermitidas);
  const porId = new Map(pessoas.map((p) => [p.id, p]));
  const itens = [];
  for (const r of registros) {
    const p = porId.get(r.id);
    if (!p?.setor || !p.ativo || !permitidas.has(p.loja) || (loja && p.loja !== loja)) continue;
    const descanso = ['Férias', 'Folga'].includes(r.tipo);
    const evento =
      TIPOS_EVENTO.includes(r.tipo) &&
      r.compartilharAgenda === true &&
      !['Feedback', 'Acompanhamento'].includes(r.tipo);
    if (!descanso && !evento) continue;
    const categoria = descanso ? r.tipo : 'Evento';
    if (tipo && categoria !== tipo) continue;
    const final = r.fim || r.data;
    if (!dataValida(r.data) || !dataValida(final) || final < r.data || r.data > fim) continue;
    const periodos = ocorrenciasNoPeriodo(evento ? r : { ...r, frequencia: 'unica' }, inicio, fim);
    for (const periodo of periodos)
      itens.push({
        pessoaId: p.id,
        nome: p.nome,
        loja: p.loja,
        tipo: r.tipo,
        categoria,
        titulo: evento ? String(r.titulo || r.tipo) : r.tipo,
        ...periodo,
        recorrencia: evento ? resumoRecorrencia(r) : '',
        inicioHora: evento ? r.inicioHora || '' : '',
        fimHora: evento ? r.fimHora || '' : '',
      });
  }
  return itens.sort(
    (a, b) =>
      a.inicio.localeCompare(b.inicio) ||
      a.inicioHora.localeCompare(b.inicioHora) ||
      a.nome.localeCompare(b.nome, 'pt-BR')
  );
}
