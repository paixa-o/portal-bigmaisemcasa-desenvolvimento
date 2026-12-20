import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ler = (name) => readFileSync(new URL('../supabase/desenvolvimento/'+name,import.meta.url),'utf8');
const captura = ler('paridade-v734-captura-snapshot-imutavel-dev.sql');
const protecao = ler('paridade-v734-proteger-envios-selados-dev.sql');
const encerramento = ler('paridade-v734-fixar-encerramento-dev.sql');
test('captura somente de novos envios e proteção permanente do snapshot',()=>{
 assert.match(captura,/CREATE TRIGGER producao_capturar_snapshot_v1\s+AFTER INSERT/);
 assert.match(captura,/CREATE TRIGGER producao_proteger_snapshot_v1\s+BEFORE DELETE OR UPDATE/);
 assert.match(captura,/INSERT INTO bigmais_exp\.producao_designacao_snapshot_v1/);
 assert.match(captura,/Snapshot de envio imutável/);
 assert.match(captura,/count\(\*\) FROM bigmais_exp\.producao_designacao_snapshot_v1/);
 assert.match(captura,/REVOKE ALL ON FUNCTION bigmais_exp\.producao_capturar_snapshot_v1/);
 assert.match(captura,/REVOKE ALL ON FUNCTION bigmais_exp\.producao_proteger_snapshot_v1/);
});
test('itens, grupos e cabeçalhos de envios selados são protegidos',()=>{
 for(const n of ['cabecalho','item','grupo']){
  assert.match(protecao,new RegExp('CREATE OR REPLACE FUNCTION bigmais_exp\\.producao_proteger_envio_'+n+'_v740'));
  assert.match(protecao,new RegExp('CREATE TRIGGER producao_proteger_envio_'+n+'_v740'));
  assert.match(protecao,new RegExp('REVOKE ALL ON FUNCTION bigmais_exp\\.producao_proteger_envio_'+n+'_v740'));
 }
 assert.match(protecao,/transacao_envio<>txid_current\(\)/);
 assert.match(protecao,/quantidade,NEW\.unidade,NEW\.revisao_origem/);
 assert.match(protecao,/item desativado não pode ser reativado/);
 assert.match(protecao,/Designação cancelada não pode ser reaberta/);
 assert.match(protecao,/Designação enviada: grupo imutável/);
});
test('encerramento fica separado da cópia de envio',()=>{
 assert.match(encerramento,/CREATE TRIGGER producao_fixar_encerramento_v1\s+AFTER UPDATE OF finalizado_em/);
 assert.match(encerramento,/registro_encerramento=jsonb_build_object/);
 assert.match(encerramento,/quantidade_separada/);
 assert.match(encerramento,/WHEN \(\(old\.finalizado_em IS NULL\)/);
 assert.match(encerramento,/REVOKE ALL ON FUNCTION bigmais_exp\.producao_fixar_encerramento_v1/);
});
test('migrações do DEV não contêm URL ou referência de banco da produção',()=>{
 for(const sql of [captura,protecao,encerramento]){
  assert.doesNotMatch(sql,/vhjmucuhtgljqskxuhim|portalbigmaisemcasa\.com\.br|sb_secret_/);
  assert.match(sql,/DO \$guard\$/);
  assert.doesNotMatch(sql,/\bTRUNCATE\s+|\bDROP\s+TABLE\b/i);
 }
});
