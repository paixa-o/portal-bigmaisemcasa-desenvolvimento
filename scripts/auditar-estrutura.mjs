import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, relative, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export function arquivosPorExtensao(root, extensao) {
  function walk(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
      if (e.isDirectory()) return ['.git', 'node_modules', '_site'].includes(e.name) ? [] : walk(resolve(dir, e.name));
      return e.isFile() && e.name.endsWith(extensao) ? [resolve(dir, e.name)] : [];
    });
  }
  return walk(root).map(p => relative(root, p).split(sep).join('/')).sort();
}

export function linksCss(html) {
  return [...html.matchAll(/<link\b[^>]*>/gi)].flatMap(m => {
    const attrs = Object.fromEntries([...m[0].matchAll(/\b([\w-]+)\s*=\s*(["'])(.*?)\2/gi)]
      .map(a => [a[1].toLowerCase(), a[3]]));
    const href = attrs.href?.split(/[?#]/)[0];
    if (!href || !href.endsWith('.css') || !attrs.rel?.toLowerCase().split(/\s+/).includes('stylesheet')) return [];
    return [{ href, media: attrs.media || 'all' }];
  });
}

// Varredura lexical conservadora para blocos CSS. Registra a cadeia de
// contextos e as declarações sem interpretar especificidade ou a cascata.
// Não é um analisador de conformidade e nunca remove estilos.
export function blocosCss(source) {
  const pilha = [], blocos = [];
  let inicio = 0, parenteses = 0, colchetes = 0, linha = 1;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\n') linha++;
    if (c === '\\') {
      if (source[i + 1] === '\n') linha++;
      i++; continue;
    }
    if (c === '/' && source[i + 1] === '*') {
      const fim = source.indexOf('*/', i + 2);
      if (fim < 0) throw Error('Comentário CSS não fechado.');
      linha += source.slice(i, fim + 2).split('\n').length - 1;
      i = fim + 1; continue;
    }
    if (c === '"' || c === "'") {
      const aspas = c;
      let fechado = false;
      for (i++; i < source.length; i++) {
        if (source[i] === '\n') linha++;
        if (source[i] === '\\') {
          if (source[i + 1] === '\n') linha++;
          i++; continue;
        }
        if (source[i] === aspas) { fechado = true; break; }
      }
      if (!fechado) throw Error('String CSS não fechada.');
      continue;
    }
    if (c === '(') parenteses++;
    else if (c === ')') parenteses--;
    else if (c === '[') colchetes++;
    else if (c === ']') colchetes--;
    if (parenteses || colchetes) continue;
    if (c === '{') {
      const cabecalho = source.slice(inicio, i).trim();
      if (pilha.length) pilha.at(-1).filhos = true;
      pilha.push({ cabecalho, abertura: i, linha, filhos: false,
        contexto: pilha.map(x => x.cabecalho) });
      inicio = i + 1;
    } else if (c === '}') {
      const bloco = pilha.pop();
      if (!bloco) throw Error('Chave CSS inesperada.');
      if (!bloco.filhos && bloco.cabecalho && !bloco.cabecalho.startsWith('@') &&
          !bloco.cabecalho.includes('/*')) {
        blocos.push({ seletor: bloco.cabecalho, contexto: bloco.contexto,
          corpo: source.slice(bloco.abertura + 1, i).trim(), linha: bloco.linha });
      }
      inicio = i + 1;
    } else if (c === ';') inicio = i + 1;
  }
  if (pilha.length || parenteses || colchetes) throw Error('Delimitador CSS não fechado.');
  return blocos;
}

export function candidatosCss(source) {
  const grupos = new Map();
  for (const bloco of blocosCss(source)) {
    if (!bloco.corpo) continue;
    const chave = JSON.stringify([bloco.seletor, bloco.corpo]);
    const grupo = grupos.get(chave) || { seletor: bloco.seletor, linhas: [], ocorrencias: [] };
    grupo.linhas.push(bloco.linha);
    grupo.ocorrencias.push({ linha: bloco.linha, contexto: bloco.contexto });
    grupos.set(chave, grupo);
  }
  return [...grupos.values()].filter(g => g.linhas.length > 1).map(g => ({
    ...g,
    mesmoContexto: new Set(g.ocorrencias.map(o => JSON.stringify(o.contexto))).size === 1
  }));
}

export function auditarEstrutura(root) {
  const inventario = JSON.parse(readFileSync(resolve(root, 'docs/inventario-estrutura.json'), 'utf8'));
  const css = arquivosPorExtensao(root, '.css');
  const sql = arquivosPorExtensao(root, '.sql');
  const html = arquivosPorExtensao(root, '.html');
  const erros = [];
  const comparar = (tipo, atual, esperado) => {
    const a = [...atual].sort(), b = [...esperado].sort();
    if (JSON.stringify(a) !== JSON.stringify(b)) erros.push('Inventário de ' + tipo + ' divergente: revise docs/inventario-estrutura.json.');
  };
  comparar('CSS', css, inventario.css.map(x => x.arquivo));
  comparar('SQL', sql, inventario.sql.map(x => x.arquivo));
  comparar('HTML', html, Object.keys(inventario.ordemCss));
  for (const arquivo of html) {
    const links = linksCss(readFileSync(resolve(root, arquivo), 'utf8'));
    if (JSON.stringify(links) !== JSON.stringify(inventario.ordemCss[arquivo])) erros.push('Ordem ou mídia CSS alterada: ' + arquivo);
    for (const {href} of links) {
      if (/^(?:[a-z]+:|\/\/)/i.test(href)) continue;
      const target = resolve(root, dirname(arquivo), href);
      if (!target.startsWith(resolve(root) + sep) || !existsSync(target)) erros.push('CSS local ausente: ' + arquivo + ' -> ' + href);
    }
  }
  const workflow = readFileSync(resolve(root, '.github/workflows/publicar-desenvolvimento-v5.yml'), 'utf8');
  const lista = workflow.match(/done <<'ARQUIVOS'\s*\n([\s\S]*?)\n\s*ARQUIVOS/);
  if (!lista) erros.push('Lista pública não encontrada no workflow.');
  else for (const linha of lista[1].split('\n').map(x => x.trim())) {
    if (/\.sql$/i.test(linha) || /^(docs|supabase|tests|scripts)\//.test(linha)) erros.push('Arquivo interno na publicação: ' + linha);
  }
  const candidatos = css.flatMap(arquivo => candidatosCss(readFileSync(resolve(root, arquivo),'utf8')).map(g=>({arquivo,...g})));
  return { css:css.length, sql:sql.length, html:html.length, erros, candidatos };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const resultado = auditarEstrutura(root);
  console.log(JSON.stringify(resultado, null, 2));
  if (resultado.erros.length) process.exitCode = 1;
}
