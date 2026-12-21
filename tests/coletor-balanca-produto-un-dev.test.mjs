import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  interpretarEtiquetaBalanca,
  eanCurtoCorrespondeEtiqueta,
  localizarBipe,
  situacaoQuantidade
} from '../producao/coletor-ui.mjs';
import { sugestaoLocal } from '../coletor/offline.mjs';

// Apenas valores em memória. EAN, SKU e descrição são de produtos reais do catálogo DEV.
// Os códigos EAN13 abaixo são montados somente nos testes; nenhum registro é inserido.
const etiqueta = (eanCurto,variavel='00450') => {
  const doze='2'+eanCurto+variavel;
  assert.match(doze,/^2\d{11}$/);
  const soma=[...doze].reduce((s,c,i)=>s+Number(c)*(i%2?3:1),0);
  return doze+((10-soma%10)%10);
};
const hortela={sku:'10088',ean:'211260',descricao:'Hortelã Unidade',
  unidade_designada:'UN',piloto_real:true};
const nabo={sku:'10777',ean:'243636',descricao:'Nabo Unidade',
  unidade_designada:'UN',piloto_real:true};

test('etiqueta válida de produto por UN é localizada sem interpretar o campo variável',()=>{
  const codigo=etiqueta(hortela.ean,'00450');
  const r=localizarBipe([[hortela]],codigo);
  assert.equal(r.grupos.length,1);
  assert.equal(r.grupos[0][0].sku,'10088');
  assert.equal(r.etiqueta.valida,true);
  assert.equal(r.etiqueta.campoVariavel,'00450');
  assert.equal(r.grupos[0][0].unidade_designada,'UN');
  assert.equal(r.erro,null);
  assert.equal(situacaoQuantidade('1',2,'UN')?.tipo,'PARCIAL');
  assert.equal(situacaoQuantidade('2',2,'UN')?.tipo,'INTEGRAL');
  assert.equal(situacaoQuantidade('0,450',2,'UN'),null);
});

test('EAN curto de 5+DV também reconhece etiqueta sem alterar a unidade',()=>{
  const code=etiqueta('211260','00000');
  const l=interpretarEtiquetaBalanca(code);
  assert.equal(eanCurtoCorrespondeEtiqueta(hortela.ean,l),true);
  const l2=interpretarEtiquetaBalanca(etiqueta('211269','00000'));
  assert.equal(eanCurtoCorrespondeEtiqueta(hortela.ean,l2),true);
});

test('SKU exato prevalece e leitura ambígua ou inválida nunca seleciona automaticamente',()=>{
  const code=etiqueta(hortela.ean);
  assert.equal(localizarBipe([[hortela],[nabo]],code).grupos.length,1);
  assert.equal(localizarBipe([[hortela],[{...hortela,sku:'outra-referencia'}]],code).grupos.length,2);
  assert.equal(localizarBipe([[hortela]],code.slice(0,-1)+(code.at(-1)==='5'?'6':'5')).grupos.length,0);
  assert.equal(localizarBipe([[hortela]],hortela.sku).etiqueta,null);
  assert.equal(localizarBipe([[hortela]],etiqueta(nabo.ean)).grupos.length,0);
  assert.equal(localizarBipe([[{...hortela,piloto_real:false}]],code).grupos.length,0);
});

test('catálogo offline também reconhece etiqueta de produto unitário somente se inequívoca',()=>{
 const codigo=etiqueta(hortela.ean);
 const cache={'9|10088':{sku:hortela.sku,ean:hortela.ean,descricao:hortela.descricao,unidade:'UN'}};
 const found=sugestaoLocal(cache,'9',codigo);
 assert.equal(found?.sku,'10088');
 assert.equal(sugestaoLocal(cache,'8',codigo),null);
 const ambiguous={...cache,'9|10088b':{sku:'produto-divergente',ean:hortela.ean,descricao:'Cadastro duplicado',unidade:'UN'}};
 assert.equal(sugestaoLocal(ambiguous,'9',codigo),null);
});

test('interface mantém quantidade por UN e não pede KG após etiqueta unitária',()=>{
 const ui=readFileSync(new URL('../producao/coletor-ui.mjs',import.meta.url),'utf8');
 assert.match(ui,/etiqueta && pesavel/);
 assert.match(ui,/Conte as unidades separadas; não utilize o peso ou preço da etiqueta como quantidade/);
 assert.match(ui,/i\.unidade_designada === 'KG' \?/);
 assert.match(ui,/eanCurtoCorrespondeEtiqueta\(i\.ean, etiqueta\)/);
 assert.doesNotMatch(ui,/i\.unidade_designada === 'KG' &&\s*i\.piloto_real === true/);
});

test('RPCs existentes preservam DV, ambiguidade e confirmação de quantidade',()=>{
 const sql=readFileSync(new URL('../supabase/desenvolvimento/coletor-balanca-produtos-un-v1-20261221.sql',import.meta.url),'utf8');
 assert.match(sql,/pr\.unidade IN \('PESO','UNIDADE'\)/);
 assert.match(sql,/v_dv=substring\(v_codigo from 13 for 1\)::int/);
 assert.match(sql,/AMBIGUO/);
 assert.match(sql,/v_item->>'unidade_designada'='UN' AND v_q<>trunc\(v_q\)/);
 assert.match(sql,/campo variável|campo vari[aá]vel/i);
 assert.doesNotMatch(sql,/DROP TABLE|TRUNCATE TABLE/);
});
