import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const ler=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const js=ler('global/js/produtos/gestao-catalogo.js');
const ajuda=ler('global/js/ajuda-contextual.js');
const manual=ler('docs/MANUAL-DO-USUARIO.md');

test('Argox ajusta densidade sem baixar a fonte de produtos de 9 pt',()=>{
  assert.match(js,/const perfis=argox\?\[/);
  assert.ok(js.includes('{fonte:sortidos.length<=16?10.5:10,compacto:false}'));
  assert.ok(js.includes('{fonte:9.6,compacto:true}'));
  assert.ok(js.includes('{fonte:9,compacto:true}'));
  assert.ok(js.includes("const paddingLinha=compacto?'0.16mm':'0.75mm'"));
  assert.ok(js.includes("const espacamentoLinha=compacto?'1.14':'1.23'"));
  assert.ok(js.includes("compacto?'3mm 4mm':'3.6mm 4mm'"));
});

test('Argox usa largura extra quando SKU genérico fica vazio, mas preserva coluna quando tem marcas',()=>{
  assert.ok(js.includes("const colunas=conferido?'13% 18% minmax(0,1fr)':'13% 9% minmax(0,1fr)'"));
  assert.ok(js.includes("sku:conferido?marcas.get(i).sku:''"));
  assert.ok(js.includes("const linhasTermicas=argox?sortidos.map"));
  assert.ok(js.includes("contagem.embalagens"));
});

test('mede o conteúdo realmente renderizado incluindo a última linha e observação',()=>{
  assert.ok(js.includes('function cabeNaEtiqueta(css)'));
  assert.ok(js.includes("const frame=document.createElement('iframe')"));
  assert.ok(js.includes("frame.setAttribute('aria-hidden','true')"));
  assert.ok(js.includes('doc.write('));
  assert.ok(js.includes('etiqueta(quantidade)'));
  assert.ok(js.includes("const ultimo=folha?.lastElementChild"));
  assert.ok(js.includes('getComputedStyle(folha)'));
  assert.ok(js.includes('folhar.bottom-parseFloat(estilo.paddingBottom)-2'));
  assert.ok(js.includes('ultimo.getBoundingClientRect().bottom<=limite'));
  assert.ok(js.includes('frame.remove()'));
  assert.doesNotMatch(js,/alturaEstimativaMm>143/);
});

test('não gera impressão com linhas cortadas, mantém A4 e uma etiqueta por cesta',()=>{
  assert.ok(js.includes('if(cabeNaEtiqueta(candidato))'));
  assert.ok(js.includes('if(!cssFinal)return msg('));
  assert.ok(js.includes('A composição não cabe com legibilidade'));
  assert.ok(js.includes('Use A4 ou reduza as descrições'));
  assert.ok(js.includes('const paginas=argox?Array.from({length:quantidade}'));
  assert.ok(js.includes("const tamanho=argox?'104.1mm 152.4mm':'A4'"));
  assert.ok(js.includes('<table class="tabela-a4">'));
  assert.ok(js.includes('x.quantidade*quantidade'));
  assert.ok(js.includes('window.print()'));
});

test('mantém saída preto e branco, e registra o procedimento nos dois contextos',()=>{
  assert.ok(js.includes('background-color:#fff!important'));
  assert.ok(js.includes('color:#000!important'));
  assert.ok(js.includes('border-bottom:0.18mm solid #000!important'));
  assert.ok(manual.includes('20 itens'));
  assert.ok(ajuda.includes('20 itens'));
});
