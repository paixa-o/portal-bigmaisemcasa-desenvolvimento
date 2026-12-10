import test from 'node:test';
import assert from 'node:assert/strict';
import {alvos,adicionais,transformar,gerarEnsaio} from './preparar-producao-oficial.mjs';
test('manifesto sem duplicidade e com contratos de execução fechados',()=>{
 assert.equal(alvos.length,13);
 assert.equal(new Set(alvos.map(x=>x.sig)).size,13);
 assert.ok(alvos.every(x=>/^[0-9a-f]{32}$/.test(x.hash)&&typeof x.service==='boolean'));
 assert.equal(adicionais.length,10);
});
test('rejeita catálogo incompleto ou adulterado',()=>{
 assert.throws(()=>gerarEnsaio([]),/13 alvos/);
 assert.throws(()=>gerarEnsaio(alvos.map(x=>({...x,def:'alterado'}))),/Definição alterada/);
 assert.throws(()=>transformar('producao_itens_internos_v2',"CREATE OR REPLACE FUNCTION x SET search_path TO ''"),/Predicado/);
});
test('predicado elimina alternativa fictícia sem remover condições vizinhas',()=>{
 const inSql="CREATE OR REPLACE FUNCTION x SET search_path TO '' WHERE p.arquivo_id IS NULL AND ((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id='999999999001'))))) OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id))) AND p.loja_id=ANY(lojas)";
 const sql=transformar('producao_itens_internos_v2',inSql);
 assert.equal(sql,"CREATE OR REPLACE FUNCTION x SET search_path TO '' WHERE p.arquivo_id IS NULL AND (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)) AND p.loja_id=ANY(lojas)");
});
