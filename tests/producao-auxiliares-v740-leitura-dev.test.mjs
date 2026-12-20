import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const sql=readFileSync(new URL('../supabase/desenvolvimento/paridade-v734-auxiliares-v740-leitura-dev.sql',import.meta.url),'utf8');
const functions=[
  "producao_acougue_instrucao_v740",
  "producao_acougue_tipo_envio_v740",
  "producao_coletor_tem_pendencias_v740",
  "producao_acougue_estado_v740",
  "producao_acougue_estado_efetivo_v740",
  "producao_acougue_envio_elegivel_v740",
  "producao_previa_complemento_v740",
  "producao_gestao_envios_v740",
  "producao_acougue_gestao_envios_v740",
  "producao_coletor_envios_v740"
];
test('dez auxiliares v740 são somente-leitura e não ganham EXECUTE público',()=>{
 assert.equal(functions.length,10);
 for(const name of functions){
  const prefix='CREATE OR REPLACE FUNCTION bigmais_exp.'+name+'(';
  const start=sql.indexOf(prefix);
  assert(start>=0,name+' ausente');
  const end=sql.indexOf('REVOKE ALL ON FUNCTION bigmais_exp.'+name+'(',start);
  assert(end>start,name+' sem REVOKE');
  const body=sql.slice(start,end);
  assert.match(body,/\bSTABLE\b/);
  assert.doesNotMatch(body,/\bSECURITY DEFINER\b/);
  assert.doesNotMatch(body,/\b(?:INSERT\s+INTO|UPDATE\s+[a-z_]|DELETE\s+FROM|TRUNCATE)\b/i);
  assert.match(sql.slice(end,end+250),/PUBLIC, anon, authenticated, service_role/);
 }
});
test('consultas v740 auxiliares não instalam gatilhos nem expõem URLs oficiais',()=>{
 assert.doesNotMatch(sql,/\bCREATE TRIGGER\b|\bENABLE TRIGGER\b/);
 assert.doesNotMatch(sql,/portalbigmaisemcasa\.com\.br|vhjmucuhtgljqskxuhim/);
 assert.match(sql,/DO \$guard\$/);
 assert.match(sql,/DO \$check\$/);
});
