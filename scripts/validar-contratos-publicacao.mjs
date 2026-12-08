import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function lerAtributos(html, tag) {
  const pattern = new RegExp('<' + tag + '\\b(?:[^>"\\x27]|"[^"]*"|\\x27[^\\x27]*\\x27)*>', 'gi');
  return Array.from(html.matchAll(pattern), ([elemento]) => {
    const attrs = Object.create(null);
    const corpo = elemento.slice(tag.length + 1, -1);
    const pares = /([^\s=/"'<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+))/g;
    for (const [, chave, duplas, simples, semAspas] of corpo.matchAll(pares)) {
      const nome = chave.toLowerCase();
      assert.ok(!(nome in attrs), 'Atributo duplicado: ' + nome);
      attrs[nome] = duplas ?? simples ?? semAspas;
    }
    return attrs;
  });
}

export function lerConstante(config, nome) {
  const pattern = new RegExp('^\\s*const\\s+' + nome + '\\s*=\\s*(["\\x27])([^"\\x27\\r\\n]+)\\1\\s*;?\\s*$', 'gm');
  const matches = [...config.matchAll(pattern)];
  assert.equal(matches.length, 1, 'Constante ausente ou ambígua: ' + nome);
  return matches[0][2];
}

export function validarMetadado(html, nome, valor) {
  const metas = lerAtributos(html, 'meta').filter((m) => m.name === nome);
  assert.equal(metas.length, 1, 'Metadado ausente ou duplicado: ' + nome);
  assert.equal(metas[0].content, valor, 'Metadado divergente: ' + nome);
}

export function validarRedirecionamento(html) {
  const metas = lerAtributos(html, 'meta').filter(
    (m) => m['http-equiv']?.toLowerCase() === 'refresh'
  );
  assert.equal(metas.length, 1, 'Redirecionamento ausente ou duplicado');
  const match = /^\s*0\s*;\s*url\s*=\s*(\.\/motorista\/index\.html(?:\?_portal=[a-zA-Z0-9._-]+)?)\s*$/i.exec(metas[0].content ?? '');
  assert.ok(match, 'Destino de motorista incompatível');
  assert.ok(lerAtributos(html, 'a').some((a) => a.href === match[1]), 'Link alternativo incompatível');
}

export function validarSite(raiz) {
  const ler = (arquivo) => readFileSync(resolve(raiz, arquivo), 'utf8');
  const { versao } = JSON.parse(ler('versao.json'));
  assert.ok(typeof versao === 'string' && versao.trim(), 'Versão inválida');
  const config = ler('global/js/config.js');
  assert.equal(lerConstante(config, 'AMBIENTE_PORTAL'), 'desenvolvimento');
  assert.equal(lerConstante(config, 'VERSAO_PORTAL'), versao);
  for (const arquivo of ['index.html', 'entregas/motorista/index.html', 'horas/index.html', 'coletor/index.html']) {
    validarMetadado(ler(arquivo), 'portal-versao', versao);
  }
  validarRedirecionamento(ler('entregas/motorista.html'));
  console.log('Contratos de ambiente, versão e rota pública validados.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  validarSite(process.argv[2] || '.');
}
