// Ensaio privado de compilação integral, sem conexão, sem grants novos, sem COMMIT.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validarCatalogo} from './preparar-dossie-delta.mjs';
import {alvos as origem,transformarDefinicao} from './preparar-origem-oficial.mjs';
import {adicionais,transformar} from './preparar-producao-oficial.mjs';
import * as identidade from './preparar-identidade-oficial.mjs';
import * as permissoes from './preparar-permissoes-oficial.mjs';
import * as perfis from './preparar-perfis-oficial.mjs';
import {preparar as consulta} from './preparar-consulta-oficial.mjs';

const quote=s=>"'"+s.replaceAll("'","''")+"'";
const assinatura=r=>r.esquema+'.'+r.nome+'('+r.tipos+')';
const hash=s=>createHash('md5').update(s,'utf8').digest('hex');
export const preservar=new Set(['bigmais_exp_excluir_modelo_dev88','bigmais_exp_admin_salvar_modelo','bigmais_exp_autorizar_reset46','bigmais_exp_editar_dev_trc']);
export function plano(m,oficial,dev){
 const o=validarCatalogo(oficial,m.oficial),d=validarCatalogo(dev,m.dev);
 const mods=[identidade,permissoes,perfis];
 const r=m.delta.map(x=>{
  const n=d.get(x.assinatura),a=o.get(x.assinatura);assert.ok(n);
  if(a){
   if(preservar.has(a.nome))return {...x,decisao:'preservar-oficial',sql:a.def};
   const mod=mods.find(z=>z.contratos.some(t=>t.nome===a.nome&&t.tipos===a.tipos));
   assert.ok(mod,'Reconciliação ausente: '+x.assinatura);
   return {...x,decisao:'reconciliada',sql:mod.adaptar(a.nome,a.def)};
  }
  let sql=n.def;
  if(origem.some(z=>z.nome===n.nome))sql=transformarDefinicao(n.nome,sql);
  else if(adicionais.some(z=>z.nome===n.nome))sql=transformar(n.nome,sql);
  if(n.nome==='producao_piloto_real_ativo'){
   assert.match(sql,/SELECT true\b/);assert.equal(sql.split('SELECT true').length,2);
   sql=sql.replace('SELECT true','SELECT false');
  }
  return {...x,decisao:'nova-para-compilacao-sem-grant',sql};
 });
 assert.equal(r.length,113);
 assert.equal(r.filter(x=>x.decisao==='preservar-oficial').length,4);
 assert.equal(r.filter(x=>x.decisao==='reconciliada').length,14);
 assert.equal(r.filter(x=>x.decisao==='nova-para-compilacao-sem-grant').length,95);
 return r;
}
export function compor({m,oficial,dev,view,estrutura,v1,v4,checks,objetos}){
 assert.equal(m.status,'BLOQUEADO');
 assert.equal(hash(view.def),objetos.viewHash,'View divergente');
 assert.ok(Array.isArray(view.reloptions)&&view.reloptions.includes('security_invoker=true'));
 const p=plano(m,oficial,dev);
 assert.ok(estrutura.trimEnd().endsWith('ROLLBACK;'));
 let ddl=estrutura.trimEnd().replace(/^BEGIN;\s*/,'').replace(/ROLLBACK;$/,'');
 // O arquivo histórico pode conter comentários antes de BEGIN.
 ddl=ddl.replace(/^BEGIN;\s*$/m,'');
 for(const l of ['ALTER TABLE bigmais_exp."colaboradores_vinculos" ADD CONSTRAINT "colaborador_finalidade_v1" TRIGGER DEFERRABLE INITIALLY DEFERRED;','ALTER TABLE bigmais_exp."entregadores" ADD CONSTRAINT "funcionario_finalidade_v1" TRIGGER DEFERRABLE INITIALLY DEFERRED;']){
  assert.equal(ddl.split(l).length,2);ddl=ddl.replace(l,'-- Instalar gatilho real depois da compilação.');
 }
 assert.doesNotMatch(ddl,/^\s*(BEGIN|COMMIT|ROLLBACK);/mi);
 let c=consulta(v1,v4).trimEnd().replace(/^BEGIN;\n/,'').replace(/ROLLBACK;$/,'');
 assert.doesNotMatch(c,/^\s*(BEGIN|COMMIT|ROLLBACK);/mi);
 const altered=p.filter(x=>x.decisao!=='preservar-oficial');
 const create=altered.map(x=>x.sql.trimEnd()+';');
 const revoke=p.filter(x=>x.decisao==='nova-para-compilacao-sem-grant').map(x=>'REVOKE ALL ON FUNCTION '+x.assinatura+' FROM PUBLIC,anon,authenticated,service_role;');
 const guard=m.oficial.map(x=>"IF md5(pg_get_functiondef(to_regprocedure("+quote(x.assinatura)+"))) IS DISTINCT FROM "+quote(x.hash)+" THEN RAISE EXCEPTION 'Base oficial divergente: %',"+quote(x.assinatura)+"; END IF;");
 const absent=m.delta.filter(x=>x.situacao==='nova').map(x=>"IF to_regprocedure("+quote(x.assinatura)+") IS NOT NULL THEN RAISE EXCEPTION 'Função nova já existe: %',"+quote(x.assinatura)+"; END IF;");
 const constraints=checks.alteracoes.map(x=>'ALTER TABLE bigmais_exp."'+x.tabela+'" DROP CONSTRAINT "'+x.nome+'", ADD CONSTRAINT "'+x.nome+'" '+x.depois+';');
 assert.equal(objetos.gatilhos.length,8);
 const triggers=objetos.gatilhos.filter(x=>x.nome!=='registrar_evento_solicitacao_dev').map(x=>x.def+';');
 // A consulta já instala seu próprio trigger. Todas as demais dependências ficam após as funções.
 const verify=p.filter(x=>x.decisao==='nova-para-compilacao-sem-grant').map(x=>"IF EXISTS(SELECT 1 FROM unnest(ARRAY['anon','authenticated','service_role']) r WHERE has_function_privilege(r,to_regprocedure("+quote(x.assinatura)+"),'EXECUTE')) THEN RAISE EXCEPTION 'Grant novo indevido: %',"+quote(x.assinatura)+"; END IF;");
 return [
 '-- COMPILAÇÃO PRIVADA EM CLONE LOCAL. NÃO É MIGRAÇÃO OFICIAL. NENHUMA AUTORIZAÇÃO NOVA.',
 'BEGIN;', "SET LOCAL lock_timeout='3s';", "SET LOCAL statement_timeout='120s';",
 "DO $local$ BEGIN IF current_database()<>'bigmais_ensaio' OR (inet_server_addr() IS NOT NULL AND inet_server_addr() NOT IN ('127.0.0.1'::inet,'::1'::inet)) OR current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Somente clone local isolado'; END IF;",
 ...guard,...absent,'END $local$;',
 ddl,
 // Apenas registro inicial das assinaturas para resolver dependências circulares.
 'SET LOCAL check_function_bodies=off;',
 c,
 ...create,
 'CREATE VIEW bigmais_exp.producao_identidades_separacao_v1 WITH (security_invoker=true) AS '+view.def.trimEnd().replace(/;$/,'')+';',
 'REVOKE ALL ON bigmais_exp.producao_identidades_separacao_v1 FROM PUBLIC,anon,authenticated,service_role;',
 'SET LOCAL check_function_bodies=on;',
 ...create,
 ...revoke,
 ...constraints,...triggers,
 'DO $verify$ BEGIN',
 ...verify,
 "IF bigmais_exp.producao_piloto_real_ativo() IS DISTINCT FROM false THEN RAISE EXCEPTION 'Modo operacional habilitado no ensaio'; END IF;",
 "IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('bigmais_exp','bigmais_consulta_privada') AND c.relkind='r' AND c.relrowsecurity)<>50 THEN RAISE EXCEPTION 'Estrutura incompleta'; END IF;",
 "IF (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('bigmais_exp','bigmais_consulta_privada') AND NOT t.tgisinternal)<>31 THEN RAISE EXCEPTION 'Gatilhos incompletos'; END IF;",
 'END $verify$;', 'ROLLBACK;', ''
 ].join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [oficial,dev,view,out]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok([oficial,dev,view,out].every(p=>p&&isAbsolute(p)&&resolve(p)!==root&&!resolve(p).startsWith(root+sep)),'Use somente arquivos privados externos ao repositório');
 const ler=p=>readFileSync(resolve(root,p),'utf8'),json=p=>JSON.parse(ler(p)),priv=p=>JSON.parse(readFileSync(p,'utf8'));
 const sql=compor({m:json('docs/liberacao/manifesto-delta-funcoes-2026-12-11.json'),oficial:priv(oficial),dev:priv(dev),view:priv(view),estrutura:ler('docs/liberacao/ensaio-estrutura-aditiva-2026-12-10.sql'),v1:ler('supabase/solicitacoes/consulta-cliente-dev-v1.sql'),v4:ler('supabase/solicitacoes/consulta-cliente-dev-v4-eventos.sql'),checks:json('docs/liberacao/delta-constraints-2026-12-11.json'),objetos:json('docs/liberacao/objetos-ensaio-integral-2026-12-11.json')});
 writeFileSync(out,sql,{flag:'wx',mode:0o600});
 console.log('Compilação privada preparada, sem conexão. ROLLBACK obrigatório.');
}
