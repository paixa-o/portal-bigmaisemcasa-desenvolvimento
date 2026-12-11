// Ensaio de acompanhamento a partir de scripts já rastreados. Nunca conecta ao banco.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export function preparar(v1,v4){
 assert.ok(v1.includes('create schema if not exists bigmais_consulta_privada;')&&v4.includes('create trigger registrar_evento_solicitacao_dev'),'Base de acompanhamento não reconhecida');
 assert.ok(v4.includes("if basica then")&&v4.includes("if n>20")&&v4.includes("if n>300"));
 const a=v1.indexOf('create function bigmais_consulta_privada.consultar('),z=v1.indexOf('create function public.bigmais_exp_consultar_cliente(',a);
 assert.ok(a>0&&z>a);
 const b=v4.indexOf('create or replace function bigmais_consulta_privada.consultar(');
 assert.ok(b>0);
 const structure=v1.slice(0,a)+v4.slice(0,b)+v4.slice(b)+v1.slice(z);
 return ["BEGIN;","SET LOCAL lock_timeout='3s';","SET LOCAL statement_timeout='60s';",
 "DO $guard$ BEGIN IF current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' OR EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='bigmais_consulta_privada') THEN RAISE EXCEPTION 'Ensaio isolado não confirmado ou esquema já existente'; END IF; END $guard$;",
 structure,
 "REVOKE ALL ON ALL TABLES IN SCHEMA bigmais_consulta_privada FROM PUBLIC,anon,authenticated,service_role;",
 "REVOKE ALL ON ALL SEQUENCES IN SCHEMA bigmais_consulta_privada FROM PUBLIC,anon,authenticated,service_role;",
 "REVOKE ALL ON FUNCTION bigmais_consulta_privada.registrar_evento_solicitacao() FROM PUBLIC,anon,authenticated,service_role;",
 "ROLLBACK;",""].join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=resolve(fileURLToPath(new URL('..',import.meta.url))),out=process.argv[2];
 assert.ok(out);
 const ler=p=>readFileSync(resolve(root,'supabase/solicitacoes',p),'utf8');
 writeFileSync(out,preparar(ler('consulta-cliente-dev-v1.sql'),ler('consulta-cliente-dev-v4-eventos.sql')),{flag:'wx',mode:0o600});
}
