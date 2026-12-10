// Recorrências civis: uma regra por evento, sem duplicar registros funcionais.
const DIA = 86400000;
export const FREQUENCIAS = [
  ['unica', 'Não se repete'],
  ['diaria', 'Diariamente'],
  ['semanal', 'Semanalmente'],
  ['quinzenal', 'A cada 15 dias'],
  ['mensal', 'Mensalmente'],
  ['anual', 'Anualmente'],
];

export function dataCivilValida(v) {
  return (
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}

export function validarRecorrencia(dados, data) {
  const frequencia = String(dados.frequencia || 'unica');
  if (!FREQUENCIAS.some(([k]) => k === frequencia)) throw Error('Frequência inválida.');
  const repetirAte = frequencia === 'unica' ? '' : String(dados.repetirAte || '');
  if (repetirAte && (!dataCivilValida(repetirAte) || repetirAte < data)) {
    throw Error('O fim da repetição não pode ser anterior à data inicial.');
  }
  return { frequencia, repetirAte };
}

const ms = (v) => Date.parse(v + 'T00:00:00Z');
const iso = (v) => new Date(v).toISOString().slice(0, 10);
const diaMes = (ano, mes, dia) => {
  const d = new Date(0);
  d.setUTCFullYear(ano, mes + 1, 0);
  const ultimo = d.getUTCDate();
  d.setUTCFullYear(ano, mes, Math.min(dia, ultimo));
  return d.getTime();
};

export function ocorrenciasNoPeriodo(registro, inicio, fim) {
  const data = registro.data,
    final = registro.fim || data;
  if (![data, final, inicio, fim].every(dataCivilValida) || final < data || fim < inicio) return [];
  const { frequencia, repetirAte } = validarRecorrencia(registro, data);
  const primeiro = ms(data),
    duracao = ms(final) - primeiro;
  const limite = Math.min(ms(fim), repetirAte ? ms(repetirAte) : Infinity);
  const minimo = ms(inicio) - duracao;
  if (limite < primeiro) return [];
  if (frequencia === 'unica') return primeiro >= minimo ? [{ inicio: data, fim: final }] : [];
  const base = new Date(primeiro);
  const passoDias = { diaria: 1, semanal: 7, quinzenal: 15 }[frequencia];
  const passoMeses = frequencia === 'anual' ? 12 : 1;
  const alvo = new Date(Math.max(primeiro, minimo));
  let n = passoDias
    ? Math.max(0, Math.ceil((minimo - primeiro) / (passoDias * DIA)))
    : Math.max(
        0,
        Math.floor(
          ((alvo.getUTCFullYear() - base.getUTCFullYear()) * 12 +
            alvo.getUTCMonth() -
            base.getUTCMonth()) /
            passoMeses
        ) - 1
      );
  const itens = [];
  for (; ; n++) {
    const atual = passoDias
      ? primeiro + n * passoDias * DIA
      : diaMes(base.getUTCFullYear(), base.getUTCMonth() + n * passoMeses, base.getUTCDate());
    if (atual > limite) break;
    if (atual < minimo) continue;
    itens.push({ inicio: iso(atual), fim: iso(atual + duracao) });
    if (itens.length > 367) throw Error('Reduza o período ou a duração dos eventos recorrentes.');
  }
  return itens;
}

export function resumoRecorrencia(registro) {
  const nome = FREQUENCIAS.find(([k]) => k === registro.frequencia)?.[1];
  if (!nome || registro.frequencia === 'unica') return '';
  return (
    nome +
    (registro.repetirAte
      ? ' até ' + registro.repetirAte.split('-').reverse().join('/')
      : ' · sem data de encerramento')
  );
}
