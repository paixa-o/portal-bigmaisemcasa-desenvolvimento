import { readFileSync } from 'node:fs';
import * as prettier from 'prettier';

const caminho = 'global/js/portal-supabase.js';
const original = readFileSync(caminho, 'utf8');
const opcoes = {
  ...(await prettier.resolveConfig(caminho)),
  filepath: caminho,
  parser: 'babel',
  embeddedLanguageFormatting: 'off',
};
const formatado = await prettier.format(original, opcoes);
const antes = (await prettier.__debug.parse(original, opcoes, true)).ast;
const depois = (await prettier.__debug.parse(formatado, opcoes, true)).ast;

// Registra apenas tipos e caminhos da AST, sem copiar valores ou dados do código.
const divergencias = [];
function comparar(a, b, caminho = '$', contexto = '') {
  if (divergencias.length >= 30 || Object.is(a, b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const atual = a.type || contexto;
    if (Array.isArray(a) !== Array.isArray(b)) {
      divergencias.push({ caminho, contexto: atual, motivo: 'tipo de coleção' });
      return;
    }
    if (Array.isArray(a) && a.length !== b.length) {
      divergencias.push({ caminho, contexto: atual, motivo: 'comprimento', antes: a.length, depois: b.length });
    }
    for (const chave of new Set([...Object.keys(a), ...Object.keys(b)])) {
      // Posições de origem mudam por definição quando se formata.
      if (['start', 'end', 'loc', 'range'].includes(chave)) continue;
      // Apenas metadados de grafia de literais: o campo value continua comparado.
      if (caminho.endsWith('.extra') && ['raw', 'rawValue', 'parenStart'].includes(chave)) continue;
      comparar(a[chave], b[chave], caminho + '.' + chave, atual);
    }
    return;
  }
  divergencias.push({
    caminho,
    contexto,
    motivo: typeof a === typeof b ? 'valor diferente' : 'tipo diferente',
    tipos: [typeof a, typeof b],
  });
}
comparar(antes, depois);
console.log(JSON.stringify({
  arquivo: caminho,
  versaoPrettier: prettier.version,
  caracteresOriginais: original.length,
  caracteresFormatados: formatado.length,
  divergencias,
  observacao: 'Diagnóstico somente leitura, sem posições de origem ou grafia bruta de literais; não comprova equivalência semântica.',
}, null, 2));
