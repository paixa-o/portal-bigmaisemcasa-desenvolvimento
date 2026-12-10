import test from 'node:test';
import assert from 'node:assert/strict';
import { alvos, transformarDefinicao, gerar } from './preparar-origem-oficial.mjs';
const prefix="CREATE OR REPLACE FUNCTION bigmais_exp.producao_lote_piloto_v1(r jsonb, loja text)\n RETURNS boolean\n LANGUAGE sql\n IMMUTABLE\n SET search_path TO ''\nAS $function$ ";
const pred=prefix+"SELECT coalesce(r->>'origem'='PILOTO_REAL_DEV_V1' AND jsonb_typeof(r->'lojas_piloto')='array' AND (r->'lojas_piloto') ? loja,false) $function$\n";
test('predicado mantém tipo, vínculo à loja e origem exclusiva',()=>{
 const out=transformarDefinicao(alvos[0].nome,pred);
 assert.ok(out.includes("OPERACAO_OFICIAL_V1"));
 assert.ok(out.includes("jsonb_typeof(r->'lojas_oficiais')='array'"));
 assert.ok(out.includes("(r->'lojas_oficiais') ? loja"));
 assert.doesNotMatch(out,/PILOTO_REAL_DEV_V1|lojas_piloto/);
 assert.throws(()=>transformarDefinicao(alvos[0].nome,pred.replace(" ? loja","")),/Verificação de loja ausente/);
});
test('gerador recusa catálogo incompleto, adulterado ou sem marcadores',()=>{
 assert.throws(()=>gerar([]),/exatamente/);
 const rows=alvos.map(t=>({...t,def:pred}));
 assert.throws(()=>gerar(rows),/Definição alterada/);
 assert.throws(()=>transformarDefinicao(alvos[1].nome,pred),/Ramo experimental/);
 assert.throws(()=>transformarDefinicao(alvos[2].nome,pred),/Ramo experimental/);
});
