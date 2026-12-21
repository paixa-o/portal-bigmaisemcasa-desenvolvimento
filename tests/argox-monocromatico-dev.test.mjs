import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const js=read('global/js/produtos/gestao-catalogo.js');
const manual=read('docs/MANUAL-DO-USUARIO.md');
const pdf=read('docs/MANUAL-DO-USUARIO.pdf');
const help=read('global/js/ajuda-contextual.js');
const html=read('index.html');

test('Argox usa linhas próprias em vez de tabela com estilos globais do portal',()=>{
  assert.ok(js.includes('const linhasTermicas=argox?sortidos.map'));
  assert.ok(js.includes('const celulas=argox?'));
  assert.ok(js.includes('const tabela=argox?'));
  assert.ok(js.includes('class="prod-etiqueta-itens"'));
  assert.ok(js.includes('class="prod-etiqueta-cabecalho"'));
  assert.ok(js.includes('prod-etiqueta-linha'));
  assert.ok(js.includes("conferido?'13% 18% minmax(0,1fr)':'13% 9% minmax(0,1fr)'"));
  assert.ok(js.includes("'display:grid!important;grid-template-columns:'+colunas+'!important;'"));
  assert.ok(js.includes('prod-etiqueta-cabecalho span'));
  assert.ok(js.includes('prod-etiqueta-linha span'));
  assert.ok(js.includes('<table class="tabela-a4">'));
  assert.ok(js.includes("const paginas=argox?Array.from({length:quantidade}"));
});

test('Argox remove fundo cinza e efeitos mantendo preto/branco puros',()=>{
  for(const phrase of [
    'background-color:#fff!important',
    'background-image:none!important',
    'color:#000!important',
    'text-shadow:none!important',
    'box-shadow:none!important',
    'filter:none!important',
    'opacity:1!important',
    'border-radius:0!important',
    'content:none!important',
    'border-bottom:0.28mm solid #000!important',
    'border-bottom:0.18mm solid #000!important'
  ])assert.ok(js.includes(phrase),'Ausente: '+phrase);
  assert.ok(js.includes("print-color-adjust:exact"));
  assert.ok(js.includes("const tamanho=argox?'104.1mm 152.4mm':'A4'"));
  assert.ok(js.includes("argox?'104.1mm':'100%'"));
  assert.ok(js.includes("const celulas=argox?'':sortidos.map"));
});

test('A4 preserva tabela, quantidades e impressão direta no navegador',()=>{
  assert.ok(js.includes('<th>Por cesta</th><th>Total do lote</th><th>SKU</th><th>Produto</th>'));
  assert.ok(js.includes('(x.quantidade*quantidade)'));
  assert.ok(js.includes('document.body.append(area)'));
  assert.ok(js.includes('window.print()'));
  assert.ok(js.includes("sku:conferido?marcas.get(i).sku:''"));
  assert.doesNotMatch(js,/window\.open\(/);
});

test('Ajuda, manual e PDF registram regra de monocromia térmica',()=>{
  assert.ok(manual.includes('papel branco puro, texto e separadores pretos'));
  assert.ok(manual.includes('sem cinza'));
  assert.ok(help.includes('preta sobre fundo branco'));
  assert.ok(pdf.includes('Argox: fundo branco, texto e linhas pretos. Sem cinza'));
  assert.equal((pdf.match(/\/Type \/Page \/Parent/g)||[]).length,18);
  const m=pdf.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(m);
  assert.equal(pdf.slice(Number(m[1]),Number(m[1])+5),'xref\n');
  assert.ok(html.includes('dev-argox-20-itens-20261221'));
});
