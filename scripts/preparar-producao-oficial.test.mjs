import test from 'node:test';
import assert from 'node:assert/strict';
import {alvos,adicionais,transformar,gerarEnsaio,limitarConsulta,fecharLegado} from './preparar-producao-oficial.mjs';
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

test('consulta delegada antecipa filtro e preserva projeção final',()=>{
 const src="    'colaboradores',(SELECT x WHERE a.ativo AND a.nome IS NOT NULL),\n    'habilitacoes',(SELECT x WHERE a.elegivel OR a.habilitado),\n WHERE j->>'loja_id'=ANY(v_lojas)\n FROM jsonb_array_elements(v_result->'colaboradores') j WHERE x=ANY(v_lojas)";
 const out=limitarConsulta(src);
 assert.ok(out.includes("a.lojas_adicionais && v_lojas"));
 assert.ok(out.includes("l.id=ANY(v_lojas)"));
 assert.ok(out.includes("p_area='departamentos'"));
 assert.ok(out.includes("'habilitacoes','[]'::jsonb"));
 assert.ok(out.includes("WHERE j->>'loja_id'=ANY(v_lojas)"));
 assert.throws(()=>limitarConsulta(src.replace("WHERE j->>'loja_id'=ANY(v_lojas)","")),/Projeção/);
});
test('modo não habilitado bloqueia também caminho legado',()=>{
 const src="a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)\n IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;\n RETURN public.bigmais_exp_producao_mutacao_v2";
 assert.ok(fecharLegado(src).includes("IF NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION"));
 assert.throws(()=>fecharLegado(src.replace("RETURN public.bigmais_exp_producao_mutacao_v2","")),/Guarda/);
});
