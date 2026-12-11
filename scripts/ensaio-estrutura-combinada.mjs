import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {preparar} from './preparar-consulta-oficial.mjs';
const ler=p=>readFileSync(p,'utf8');
const base=ler('docs/liberacao/base-estrutural-sintetica-2026-12-11.txt');
const estrutura=ler('docs/liberacao/ensaio-estrutura-aditiva-2026-12-10.sql');
const acompanhamento=preparar(ler('supabase/solicitacoes/consulta-cliente-dev-v1.sql'),ler('supabase/solicitacoes/consulta-cliente-dev-v4-eventos.sql'));
const cortar=s=>{assert.ok(s.trim().endsWith('ROLLBACK;'));return s.replace(/\nROLLBACK;\s*$/,'\n');};
// pg_get_constraintdef retorna TRIGGER para constraints do tipo t; não é ADD CONSTRAINT.
let estrutural=cortar(estrutura);
const invalidas=["ALTER TABLE bigmais_exp.\"colaboradores_vinculos\" ADD CONSTRAINT \"colaborador_finalidade_v1\" TRIGGER DEFERRABLE INITIALLY DEFERRED;","ALTER TABLE bigmais_exp.\"entregadores\" ADD CONSTRAINT \"funcionario_finalidade_v1\" TRIGGER DEFERRABLE INITIALLY DEFERRED;"];
for(const linha of invalidas){assert.equal(estrutural.split(linha).length,2,'Gatilho histórico divergente');estrutural=estrutural.replace(linha,'-- Gatilho instalado com CREATE CONSTRAINT TRIGGER após as tabelas.');}
assert.doesNotMatch(estrutural,/ADD CONSTRAINT [^\n]+ TRIGGER /);
const finalidade=ler('docs/liberacao/dependencias-finalidade-sintetica-2026-12-11.txt');
const body=cortar(acompanhamento).replace(/^BEGIN;\n/,'');
assert.ok(!/^BEGIN;/m.test(body));
const manifest=JSON.parse(ler('docs/liberacao/delta-constraints-2026-12-11.json'));
const quote=s=>'"'+s.replaceAll('"','""')+'"';
const constraints=manifest.alteracoes.map(x=>'ALTER TABLE bigmais_exp.'+quote(x.tabela)+' DROP CONSTRAINT '+quote(x.nome)+', ADD CONSTRAINT '+quote(x.nome)+' '+x.depois+';').join('\n');
const verify="DO $test$ BEGIN\n"+
"IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='bigmais_exp' AND c.relkind='r' AND c.relrowsecurity)<>47 THEN RAISE EXCEPTION 'RLS/tabelas principais'; END IF;\n"+
"IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='bigmais_consulta_privada' AND c.relkind='r' AND c.relrowsecurity)<>3 THEN RAISE EXCEPTION 'RLS/tabelas consulta'; END IF;\n"+
"IF (SELECT count(*) FROM pg_constraint c JOIN pg_class r ON r.oid=c.conrelid JOIN pg_namespace n ON n.oid=r.relnamespace WHERE n.nspname='bigmais_exp')<>210 THEN RAISE EXCEPTION 'Restrições principais'; END IF;\n"+
"IF (SELECT count(*) FROM pg_index x JOIN pg_class c ON c.oid=x.indrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='bigmais_exp')<>103 THEN RAISE EXCEPTION 'Índices principais'; END IF;\n"+
"IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('bigmais_exp','bigmais_consulta_privada') AND c.relkind='r' AND (has_table_privilege('anon',c.oid,'INSERT,UPDATE,DELETE') OR has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE'))) THEN RAISE EXCEPTION 'Escrita direta indevida'; END IF;\n"+
"IF (SELECT count(*) FROM pg_trigger t JOIN pg_class r ON r.oid=t.tgrelid JOIN pg_namespace n ON n.oid=r.relnamespace WHERE n.nspname='bigmais_exp' AND t.tgname IN ('colaborador_finalidade_v1','funcionario_finalidade_v1') AND t.tgdeferrable AND t.tginitdeferred AND t.tgconstraint<>0)<>2 THEN RAISE EXCEPTION 'Gatilhos de finalidade ausentes'; END IF;\n"+
"END $test$;\n";
writeFileSync(process.argv[2],base+estrutural+finalidade+constraints+'\n'+body+verify+'ROLLBACK;\n',{flag:'wx',mode:0o600});
