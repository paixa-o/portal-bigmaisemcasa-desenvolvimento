import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const h=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../global/css/estrutura-modais.css',import.meta.url),'utf8');
test('estorno conserva cabeçalho e campos na área rolável, com rodapé externo',()=>{
 const dialog=h.match(/<dialog\b[^>]*\bid="estorno"[^>]*>[\s\S]*?<\/dialog>/)?.[0];
 assert.ok(dialog);
 const body=dialog.indexOf('<div data-modal-body-dev24>');
 const title=dialog.indexOf('id="estTitulo"');
 const fields=dialog.indexOf('id="estCampos"');
 const footer=dialog.indexOf('data-rodape-fixo-dev23');
 assert.ok(body>=0 && body<title && title<fields && fields<footer);
 assert.match(dialog,/<\/fieldset>\s*<p[^>]*id="estMsg"[^>]*><\/p>\s*<\/div>\s*<div class="dialogAcoes" data-rodape-fixo-dev23>/);
 assert.match(dialog,/<button id="estSalvar" type="submit">/);
 for(const id of ['estNF','estNFDev','estSEQ','estValorPedido','estValorDevolvido','estPagamento','estNaoPago','estMotivo','estObs','estIntegralDev6'])assert.ok(dialog.includes('id="'+id+'"'),id);
});
test('seletor de devolução conserva tabela, paginação e rodapé separado',()=>{
 const dialog=h.match(/<dialog\b[^>]*\bid="escolherEstDev6"[^>]*>[\s\S]*?<\/dialog>/)?.[0];
 assert.ok(dialog);
 assert.ok(dialog.indexOf('data-modal-body-dev24')<dialog.indexOf('id="escolherEstLinhasDev6"'));
 assert.ok(dialog.indexOf('id="escolherEstProxDev6"')<dialog.indexOf('data-rodape-fixo-dev23'));
 assert.match(css,/#escolherEstDev6 thead th\s*\{\s*position: static;/);
 assert.match(h,/estrutura-modais\.css\?v=3/);
});
