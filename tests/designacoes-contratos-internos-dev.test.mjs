import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/desenvolvimento/paridade-v734-designar-pedidos-admin-internos-dev.sql',import.meta.url),'utf8');

test('designação por pedido exige identidade, sessão e autorização para a loja',()=>{
 assert.match(sql,/CREATE OR REPLACE FUNCTION bigmais_exp\.producao_designar_pedidos_v1/);
 assert.match(sql,/current_user<>'postgres'/);
 assert.match(sql,/p_ator IS NULL OR p_sessao IS NULL/);
 assert.match(sql,/producao_autorizar_escrita_v2\(p_ator,p_sessao,'designar'\)/);
 assert.match(sql,/loja_no_escopo_exp/);
 assert.match(sql,/p_rota IS DISTINCT FROM 'ROTAS DIVERSAS'/);
 assert.match(sql,/p_departamento IS DISTINCT FROM 'POR PEDIDO'/);
 assert.match(sql,/p\.status_origem IN \(SELECT unnest\(bigmais_exp\.producao_status_elegiveis_v1\(\)\)\)/);
 assert.match(sql,/AND NOT EXISTS\(SELECT 1 FROM bigmais_exp\.producao_designacao_itens di WHERE di\.item_id=i\.id AND di\.ativo\)/);
});

test('configuração elegível requer administrador e revisão coerente',()=>{
 assert.match(sql,/CREATE OR REPLACE FUNCTION bigmais_exp\.producao_elegibilidade_admin_v1/);
 assert.match(sql,/bigmais_exp\.producao_grupos_admin_v1\(\)/);
 assert.match(sql,/revisao/);
 assert.match(sql,/pg_advisory_xact_lock/);
});
test('contratos internos não ampliam grants para usuário comum ou serviço',()=>{
 assert.match(sql,/REVOKE ALL ON FUNCTION bigmais_exp\.producao_designar_pedidos_v1/);
 assert.match(sql,/REVOKE ALL ON FUNCTION bigmais_exp\.producao_elegibilidade_admin_v1/);
 assert.match(sql,/FROM PUBLIC, anon, authenticated, service_role/);
 assert.doesNotMatch(sql,/GRANT EXECUTE/);
 assert.doesNotMatch(sql,/vhjmucuhtgljqskxuhim|portalbigmaisemcasa\.com\.br|sb_secret_/);
});
