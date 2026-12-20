import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../supabase/desenvolvimento/paridade-v734-grupo-modo-pedido-dev.sql',import.meta.url),'utf8');
test('grupo de PEDIDO resolve rota/departamento originais no BEFORE INSERT',()=>{
 assert.match(sql,/BEFORE INSERT ON bigmais_exp\.producao_designacao_itens/);
 assert.match(sql,/IF modo='PEDIDO' THEN/);
 for(const field of ['NEW.rota_origem','NEW.departamento_origem','NEW.grupo_origem'])assert(sql.includes(field));
 assert.match(sql,/WHEN p\.modalidade='RETIRADA'/);
 assert.match(sql,/PERFORM pg_advisory_xact_lock\(6192026,2\)/);
});
test('modo DEPARTAMENTO mantém vinculo de grupo e bloqueia agrupamento incompatível',()=>{
 assert.match(sql,/SELECT bigmais_exp\.producao_grupo_item_v1\(p\.loja_id,i\.departamento,i\.sku,NEW\.complemento_de\)/);
 assert.match(sql,/INSERT INTO bigmais_exp\.producao_designacoes_grupos_v1/);
 assert.match(sql,/IF anterior IS DISTINCT FROM v THEN RAISE EXCEPTION/);
 assert.match(sql,/md5\(pg_get_functiondef\(oid\)\)/);
});
