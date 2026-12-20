import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const sql=(name)=>readFileSync(new URL('../supabase/desenvolvimento/'+name,import.meta.url),'utf8');
const guard=sql('paridade-v734-impedir-liberacao-consumida-dev.sql');
const cycle=sql('paridade-v734-ciclo-complemento-interno-sombra-dev.sql');
const tables=sql('paridade-v734-estrutura-snapshots-reservas-dev.sql');
const internals=[
 'producao_reservar_complemento_v740',
 'producao_consumir_reserva_v740',
 'producao_liberar_reserva_complemento_v740',
 'producao_conferir_complemento_encerrado_v740',
 'producao_gestao_complemento_v740'
];

test('reservas consumidas só podem ser liberadas com encerramento inequívoco',()=>{
 assert.ok(guard.includes('CREATE TRIGGER producao_impedir_liberacao_consumida_v740'));
 assert.ok(guard.includes('BEFORE UPDATE OF liberado_em'));
 assert.ok(guard.includes('Reserva consumida exige encerramento físico inequívoco'));
 assert.ok(guard.includes('di.registro_encerramento IS NOT NULL'));
 assert.ok(guard.includes('d.finalizado_em IS NOT NULL'));
 assert.ok(guard.includes('REVOKE ALL ON FUNCTION bigmais_exp.producao_impedir_liberacao_consumida_v740'));
});

test('cinco contratos internos de complemento exigem autorização de escrita e loja',()=>{
 assert.equal(internals.length,5);
 for(const fn of internals){
  const begin=cycle.indexOf('CREATE OR REPLACE FUNCTION bigmais_exp.'+fn+'(');
  const end=cycle.indexOf('REVOKE ALL ON FUNCTION bigmais_exp.'+fn+'(',begin);
  assert.ok(begin>=0,fn+' deve existir');
  assert.ok(end>begin,fn+' deve ter revogação de EXECUTE');
  const fragment=cycle.slice(begin,end);
  assert.ok(fragment.includes("producao_autorizar_escrita_v2(p_ator,p_sessao,'complementar')"),fn+' deve autorizar');
  assert.ok(fragment.includes('producao_exigir_lojas_v2')||fn==='producao_gestao_complemento_v740',fn+' deve limitar lojas');
 }
 assert.equal((cycle.match(/REVOKE ALL ON FUNCTION bigmais_exp\.producao_\w+_v740/g)||[]).length,5);
});

test('idempotência e reservas únicas permanecem controladas',()=>{
 assert.ok(tables.includes('CREATE UNIQUE INDEX producao_reserva_complemento_ativa_v740'));
 assert.ok(tables.includes('WHERE liberado_em IS NULL'));
 assert.ok(cycle.includes('pg_advisory_xact_lock(6192026,2)'));
 assert.ok(cycle.includes("'reenvio',true"));
 assert.ok(cycle.includes('Saldo indisponível ou conferência desatualizada'));
 assert.ok(cycle.includes('Reserva consumida; utilize a conferência de encerramento'));
});

test('migrações DEV não ativam rotas públicas nem gatilhos desativados no oficial',()=>{
 for(const content of [guard,cycle]){
  assert.doesNotMatch(content,/vhjmucuhtgljqskxuhim|portalbigmaisemcasa\.com\.br|sb_secret_/);
  assert.doesNotMatch(content,/GRANT EXECUTE|CREATE OR REPLACE FUNCTION public\./i);
 }
 assert.doesNotMatch(cycle,/\bCREATE TRIGGER\b|\bALTER TRIGGER\b/);
 for(const fn of ['producao_bloquear_envio_reservado_v740','producao_bloquear_alternativa_duplicada_v740']){
  assert.doesNotMatch(cycle,new RegExp('CREATE TRIGGER '+fn));
 }
});
