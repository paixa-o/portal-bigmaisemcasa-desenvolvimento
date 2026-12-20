import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const js=load('global/js/produtos/gestao-catalogo.js');
const css=load('global/css/gestao-produtos.css');
const help=load('global/css/ajuda-contextual.css');
const manual=load('docs/MANUAL-DO-USUARIO.md');
const pdf=load('docs/MANUAL-DO-USUARIO.pdf');

test('Capa-fardo permanece na composição e é excluída dos indicadores de itens e volumes',()=>{
 assert.match(js,/const capaFardo=descricao=>/);
 assert.match(js,/filter\(x=>!capaFardo\(x\.descricao_generica\)\)/);
 assert.match(js,/produtos\.reduce\(\(a,x\)=>a\+\(Number\(x\.quantidade\)/);
 assert.match(js,/resumoCesta\(itens\)/);
 assert.match(js,/contagem=resumoCesta\(validos\)/);
 assert.match(js,/A capa-fardo é embalagem, não contabilizada/);
 assert.doesNotMatch(js,/itens\.splice\([^)]*fardo/);
});
test('A4 indica quantidade total de cestas em uma folha sem multiplicar as páginas',()=>{
 assert.match(js,/Array\.from\(\{length:quantidade\}/);
 assert.match(js,/argox\?Array\.from\([\s\S]*?\.join\(''\):etiqueta\(1\)/);
 assert.match(js,/lote=quantidade\+' cestas/);
 assert.match(js,/x\.quantidade\*quantidade/);
 assert.match(js,/Total do lote/);
 assert.match(js,/A4: uma folha para /);
});
test('Composição sem marca imprime SKU vazio e edição decimal respeita vírgula',()=>{
 assert.match(js,/sku:conferido\?marcas\.get\(i\)\.sku:''/);
 assert.match(js,/input\.addEventListener\('focus',\(\)=>input\.select\(\)\)/);
 assert.match(js,/input\.value=valor===0\?'':pt\(valor\)/);
 assert.match(js,/input\.inputMode='decimal'/);
 assert.match(js,/input\.setAttribute\('aria-invalid'/);
 assert.match(css,/font-variant-numeric:tabular-nums/);
 assert.match(css,/text-align:right/);
});
test('Manual do início combina o acabamento dos botões vizinhos',()=>{
 assert.match(help,/background:#e3e8ee;color:#243449/);
 assert.doesNotMatch(help,/background:#fff;color:#25344a/);
});
test('Manual Markdown e PDF tratam lote A4 e embalagem, com tabela verdadeira',()=>{
 assert.match(manual,/cinco cestas com dois leites/);
 assert.match(manual,/capa-fardo é embalagem/i);
 assert.match(manual,/quantidade total multiplicada/);
 const m=pdf.match(/startxref\n(\d+)\n%%EOF/);
 assert.ok(m);
 assert.equal(pdf.slice(Number(m[1]),Number(m[1])+5),'xref\n');
 assert.match(pdf,//Type /Pages /Kids/);
 assert.ok((pdf.match(//Type /Page /Parent/g)||[]).length>=10);
 assert.match(pdf,/Situa\347\343o percebida|Situa\\347\\343o percebida/);
});
