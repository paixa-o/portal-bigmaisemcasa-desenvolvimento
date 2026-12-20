import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=n=>readFileSync(new URL('../supabase/desenvolvimento/'+n,import.meta.url),'utf8');
const code=sql('paridade-v734-ultimos-7-contratos-coletor-acougue-dev.sql');
const publicMode=sql('paridade-v734-rpc-publica-designacao-por-pedido-dev.sql');
const eligibility=sql('paridade-v734-designar-status-configuraveis-dev.sql');

test('as sete funções restantes foram versionadas sem abrir execução direta',()=>{
 for(const n of ['acougue_expirar_aguardando_v731','producao_acougue_operar_v740','producao_acougue_sugestoes_operar_v740','producao_bloquear_alternativa_duplicada_v740','producao_bloquear_envio_reservado_v740','producao_coletor_operar_v740','producao_conferir_cancelamento_item_v740']){
  assert.ok(code.includes('CREATE OR REPLACE FUNCTION bigmais_exp.'+n+'('),n);
  assert.ok(code.includes('REVOKE ALL ON FUNCTION bigmais_exp.'+n+'('),n);
 }
 assert.ok(code.includes("IF (SELECT ativo FROM bigmais_exp.producao_acougue_config_v1"));
});

test('quatro gatilhos desativados na produção são igualmente desativados no DEV',()=>{
 for(const n of ['producao_bloquear_alternativa_duplicada_v740','producao_bloquear_envio_reservado_v740','producao_conferir_cancelamento_item_v740','producao_proteger_vinculo_reserva_v740']){
  assert.ok(code.includes('DISABLE TRIGGER '+n+';'),n);
 }
 assert.ok(!code.includes('ENABLE TRIGGER'));
 assert.ok(code.includes("to_regclass('cron.job') IS NOT NULL"));
});

test('designação pública por PEDIDO e modo tradicional compartilham autorização por loja',()=>{
 assert.ok(publicMode.includes("'modo_separacao'"));
 assert.ok(publicMode.includes("producao_designar_pedidos_v1("));
 assert.ok(publicMode.includes("producao_validar_grupo_designacao_v1("));
 assert.ok(publicMode.includes("producao_exigir_itens_v2("));
 assert.ok(eligibility.includes('producao_status_elegiveis_v1()'));
 assert.ok(eligibility.includes("p.pedido_id='999999999001'"));
 assert.ok(!publicMode.includes('OPERACAO_OFICIAL_V1'));
});

test('não há URLs ou identificadores oficiais nos scripts de migração de DEV',()=>{
 for(const source of [code,publicMode,eligibility]){
  assert.ok(!source.includes('vhjmucuhtgljqskxuhim'));
  assert.ok(!source.includes('portalbigmaisemcasa.com.br'));
 }
});
