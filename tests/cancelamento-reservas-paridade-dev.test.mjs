import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=name=>readFileSync(new URL('../supabase/desenvolvimento/'+name,import.meta.url),'utf8');
const reserve=read('paridade-v734-protecao-reserva-retirada-dev.sql');
const cancel=read('paridade-v734-cancelamento-interno-sombra-dev.sql');

test('retirada de pedido só admite estado comercial CANCELADO e exige autorização por sessão/loja',()=>{
 assert.match(cancel,/CREATE OR REPLACE FUNCTION bigmais_exp\.producao_retirar_pedido_cancelado_v740\(/);
 assert.match(cancel,/p\.status_origem='CANCELADO'/);
 assert.match(cancel,/p\.pedido_id=s\.pedido_id AND p\.loja_id=s\.loja_id/);
 assert.match(cancel,/producao_autorizar_escrita_v2\(p_ator,p_sessao,'cancelar'\)/);
 assert.match(cancel,/producao_exigir_lojas_v2\(a,ARRAY\[d\.loja_id\]\)/);
 assert.match(cancel,/m\.pendentes IS DISTINCT FROM 0/);
 assert.match(cancel,/Concilie os itens iniciados antes da retirada/);
 assert.match(cancel,/producao_designacao_snapshot_v1/);
});
test('gestão preserva snapshots e impede encerrar sem conferência física ou sincronização',()=>{
 assert.match(cancel,/CREATE OR REPLACE FUNCTION bigmais_exp\.producao_gestao_cancelar_v740\(/);
 assert.match(cancel,/p_dados->'confirmacao' IS DISTINCT FROM 'true'::jsonb/);
 assert.match(cancel,/producao_retirar_pedido_cancelado_v740\(p_ator,p_sessao/);
 assert.match(cancel,/Designação legada ou incompleta/);
 assert.match(cancel,/Concilie os itens iniciados antes de interromper/);
 assert.match(cancel,/motivo_encerramento_admin/);
 assert.match(cancel,/pendentes IS DISTINCT FROM 0/);
});
test('contratos de cancelamento permanecem internos e não modificam contratos públicos DEV',()=>{
 assert.match(cancel,/REVOKE ALL ON FUNCTION bigmais_exp\.producao_retirar_pedido_cancelado_v740/);
 assert.match(cancel,/REVOKE ALL ON FUNCTION bigmais_exp\.producao_gestao_cancelar_v740/);
 assert.doesNotMatch(cancel,/GRANT EXECUTE|CREATE TRIGGER|CREATE OR REPLACE FUNCTION public\./i);
 assert.doesNotMatch(cancel,/vhjmucuhtgljqskxuhim|portalbigmaisemcasa\.com\.br|sb_secret_/);
});
test('reservas só podem ser liberadas uma vez e retiradas ficam imutáveis',()=>{
 assert.match(reserve,/CREATE TRIGGER producao_proteger_reserva_v740\s+BEFORE DELETE OR UPDATE/);
 assert.match(reserve,/CREATE TRIGGER producao_proteger_pedido_retirado_v740\s+BEFORE DELETE OR UPDATE/);
 assert.match(reserve,/IF OLD\.liberado_em IS NOT NULL OR NEW\.liberado_em IS NULL/);
 assert.match(reserve,/Preserve o histórico da reserva/);
 assert.match(reserve,/REVOKE ALL ON FUNCTION bigmais_exp\.producao_proteger_reserva_v740/);
 assert.doesNotMatch(reserve,/GRANT EXECUTE|vhjmucuhtgljqskxuhim|portalbigmaisemcasa\.com\.br/);
});
