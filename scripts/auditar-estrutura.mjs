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

// Triagem textual: somente blocos simples com corpo idêntico. Não é um
// analisador de cascata; pode incluir regras em contextos @media diferentes.
export function candidatosCss(source) {
  const grupos = new Map();
  for (const m of source.matchAll(/(?:^|\n)([^{}\n]+)\s*\{([^{}]*)\}/g)) {
    const seletor = m[1].trim(), corpo = m[2].trim();
    if (!seletor || seletor.startsWith('@') || seletor.includes('/*') || !corpo) continue;
    const chave = JSON.stringify([seletor, corpo]);
    const grupo = grupos.get(chave) || { seletor, linhas: [] };
    grupo.linhas.push(source.slice(0, m.index).split('\n').length + (m[0].startsWith('\n') ? 1 : 0));
    grupos.set(chave, grupo);
  }
  return [...grupos.values()].filter(g => g.linhas.length > 1);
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
