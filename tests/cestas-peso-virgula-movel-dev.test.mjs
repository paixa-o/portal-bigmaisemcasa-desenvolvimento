import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const catalogo=read('global/js/produtos/gestao-catalogo.js');
const mascaras=read('global/js/mascaras.js');
const portal=read('global/js/portal-supabase.js');
const manual=read('docs/MANUAL-DO-USUARIO.md');
const pdf=read('docs/MANUAL-DO-USUARIO.pdf');
const ajuda=read('global/js/ajuda-contextual.js');

const formato=new Function(mascaras+'\nreturn portalQuantidadeDigitada;')();
const frag=catalogo.match(/const pesoDigitadoKg=texto=>\{[\s\S]*?\n  \};/);
assert.ok(frag,'Interpretador de peso da cesta deve permanecer disponível');
const interpretar=new Function('trim',frag[0]+'\nreturn pesoDigitadoKg;')(v=>String(v??'').trim());

test('vírgula acompanha a digitação de cada grama em tempo real',()=>{
  let tela='';
  for(const [digito,esperado] of [
    ['1','0,001'],['2','0,012'],['3','0,123'],['4','1,234'],['5','12,345']
  ]){
    tela=formato(tela+digito,'Kg');
    assert.equal(tela,esperado);
    assert.ok(Math.abs(interpretar(tela)-Number(esperado.replace(',','.')))<0.000001);
  }
});

test('máscara aceita pesos usados no portal, preserva zeros e pode limpar',()=>{
  assert.equal(formato('150','Kg'),'0,150');
  assert.equal(formato('1500','Kg'),'1,500');
  assert.equal(formato('0,012','Kg'),'0,012');
  assert.equal(formato('','Kg'),'');
  assert.equal(formato('12','Un'),'12');
  assert.ok(catalogo.includes("evento?.inputType?.startsWith('delete')"));
  assert.ok(catalogo.includes("portalQuantidadeDigitada(digitado,'Kg')"));
  assert.ok(catalogo.includes("const calculado=formatado===''?0:kg(formatado)"));
});

test('pesos e totais são atualizados no evento input sem aguardar perda do foco',()=>{
  assert.ok(catalogo.includes("input.oninput=(evento)=>"));
  assert.ok(catalogo.includes("input.value=formatado"));
  assert.ok(catalogo.includes("x[c]=calculado"));
  assert.ok(catalogo.includes("tot.textContent=totais()"));
  assert.ok(catalogo.includes("tr.querySelector('.prod-peso').textContent="));
  assert.ok(catalogo.includes("input.addEventListener('blur'"));
  assert.ok(catalogo.includes("input.inputMode='decimal'"));
  assert.ok(portal.includes("portalQuantidadeDigitada(input.value, p.unidade)"));
  assert.ok(portal.includes("portalQuantidadeDigitada(el('Qtd').value, selected.unidade)"));
});

test('manual interno e PDF explicam máscara móvel e limites de escopo',()=>{
 assert.ok(manual.includes('vírgula se desloca a cada número digitado'));
 assert.ok(manual.includes('Devolução/Troca'));
 assert.ok(ajuda.includes('a vírgula acompanha a digitação'));
 assert.ok(pdf.includes('No peso da cesta'));
 const xref=pdf.match(/startxref\n(\d+)\n%%EOF/);
 assert.ok(xref);
 assert.equal(pdf.slice(Number(xref[1]),Number(xref[1])+5),'xref\n');
 assert.equal((pdf.match(/\/Type \/Page \/Parent/g)||[]).length,18);
});
