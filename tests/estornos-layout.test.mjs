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

test('nova solicitação abre no topo, sem focar automaticamente campos no fim',()=>{
 const src=readFileSync(new URL('../global/js/portal-supabase.js',import.meta.url),'utf8');
 const trecho=src.slice(src.indexOf('function openNew()'),src.indexOf("$('novaSolicitacao').addEventListener('click', openNew)"));
 assert.match(h,/<h2 id="novaTitulo" tabindex="-1" autofocus>/);
 for(const pending of [null,{}]){
  const corpo={scrollTop:500}, chamadas=[];
  const dlg={scrollTop:100,showModal(){chamadas.push('abrir');corpo.scrollTop=900;},querySelectorAll(sel){assert.equal(sel,'[data-modal-body-dev24]');return [corpo];}};
  const titulo={focus(opts){assert.deepEqual(opts,{preventScroll:true});chamadas.push('foco');}};
  const elementos={nova:dlg,novaTitulo:titulo,novaForm:{reset(){}},novaLoja:{replaceChildren(){},add(){},value:''},loja:{value:'Loja 9'},novaMsg:{},salvarNova:{}};
  const abrir=new Function('$','busy','token','allowedCreationStores','pendingCreate','updateNewFields','syncNewControls','Option',trecho+'\nreturn openNew;')(id=>elementos[id],false,'sessao',()=>['Loja 9'],pending,()=>{},()=>{},function Option(){});
  abrir();
  assert.deepEqual(chamadas,['abrir','foco']);
  assert.equal(corpo.scrollTop,0);assert.equal(dlg.scrollTop,0);
 }
});
