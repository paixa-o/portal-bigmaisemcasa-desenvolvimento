// Compositor integral de ENSAIO, exclusivamente clone local descartável.
// Nunca implanta, não habilita operação nem concede acesso novo. Não é migração final.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {validarCatalogo} from './preparar-dossie-delta.mjs';
import * as identidade from './preparar-identidade-oficial.mjs';
import * as permissoes from './preparar-permissoes-oficial.mjs';
import * as perfis from './preparar-perfis-oficial.mjs';
import * as entregas from './preparar-entregas-oficial-2026-12-12.mjs';
import * as producao from './preparar-producao-revisao-2026-12-12.mjs';
import {alvos as origem,transformarDefinicao} from './preparar-origem-oficial.mjs';
import {adicionais,transformar} from './preparar-producao-oficial.mjs';

const quote=s=>"'"+s.replaceAll("'","''")+"'";
const hash=s=>createHash('md5').update(s,'utf8').digest('hex');
const assinatura=r=>r.esquema+'.'+r.nome+'('+r.tipos+')';
const mods=[identidade,permissoes,perfis];
export const preservar=new Set(['bigmais_exp_excluir_modelo_dev88','bigmais_exp_admin_salvar_modelo','bigmais_exp_autorizar_reset46','bigmais_exp_editar_dev_trc']);
export function plano(m,oficial,dev){
 assert.equal(m.status,'BLOQUEADO');
 assert.equal(m.oficial.length,120);assert.equal(m.dev.length,230);assert.equal(m.delta.length,137);
 const o=validarCatalogo(oficial,m.oficial),d=validarCatalogo(dev,m.dev);
 const ent=new Map(entregas.preparar(entregas.alvos.filter(a=>a.hashOficial).map(a=>o.get(a.assinatura)),entregas.alvos.map(a=>d.get(a.assinatura))).map(x=>[x.assinatura,x]));
 const prod=new Map(producao.preparar(producao.alvos.map(a=>d.get(a.assinatura))).map(x=>[x.assinatura,x]));
 const result=m.delta.map(x=>{
  const a=o.get(x.assinatura),n=d.get(x.assinatura);assert.ok(n);
  assert.equal(!!a,x.situacao==='reconciliar');
  if(ent.has(x.assinatura))return {...x,...ent.get(x.assinatura)};
  if(a){
   if(preservar.has(a.nome))return {...x,decisao:'preservar-oficial',def:a.def};
   const mod=mods.find(z=>z.contratos.some(t=>t.nome===a.nome&&t.esquema===a.esquema&&t.tipos===a.tipos));
   assert.ok(mod,'Reconciliação ausente: '+x.assinatura);
   const t=mod.contratos.find(t=>t.nome===a.nome&&t.esquema===a.esquema&&t.tipos===a.tipos);
   for(const k of ['hash','anon','authenticated','service'])assert.equal(a[k],t[k],'Base anterior divergente: '+a.nome);
   return {...x,decisao:'candidato-ensaio',def:mod.adaptar(a.nome,a.def)};
  }
  let def=n.def;
  const old=origem.find(z=>z.nome===n.nome&&z.esquema===n.esquema),extra=adicionais.find(z=>z.nome===n.nome&&z.esquema===n.esquema);
  if(prod.has(x.assinatura))def=prod.get(x.assinatura).def;
  else if(old){assert.equal(n.hash,old.hash);def=transformarDefinicao(n.nome,def)}
  else if(extra){assert.equal(n.hash,extra.hash);def=transformar(n.nome,def)}
  if(n.nome==='producao_piloto_real_ativo'){
   assert.equal(def.split('SELECT true').length,2);def=def.replace('SELECT true','SELECT false');
  }
  // O importador de massa fictícia nunca pode operar no clone integrado.
  if(n.nome==='bigmais_exp_producao_homologar_v1'){
   const i=def.indexOf('AS $function$');assert.ok(i>=0);
   def=def.slice(0,i)+"AS $function$ BEGIN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Importador legado desabilitado'; END $function$\n";
  }
  return {...x,decisao:'nova-ensaio-sem-grant',def};
 });
 assert.equal(new Set(result.map(x=>x.assinatura)).size,137);
 assert.equal(result.filter(x=>x.decisao==='preservar-oficial').length,5);
 assert.equal(result.filter(x=>x.situacao==='reconciliar'&&x.decisao!=='preservar-oficial').length,22);
 assert.equal(result.filter(x=>x.situacao==='nova').length,110);
 return result;
}
function corpo(sql){
 assert.ok(sql.trimEnd().endsWith('ROLLBACK;'));
 assert.equal((sql.match(/^BEGIN;$/gm)||[]).length,1);
 const s=sql.replace(/^BEGIN;$/m,'').trimEnd().replace(/ROLLBACK;$/,'');
 assert.doesNotMatch(s,/^\s*(BEGIN|COMMIT|ROLLBACK);/mi);return s;
}
const revoke=s=>'REVOKE ALL ON FUNCTION '+s+' FROM PUBLIC,anon,authenticated,service_role;';
const check=(s,role,want)=>"IF has_function_privilege("+quote(role)+",to_regprocedure("+quote(s)+"),'EXECUTE') IS DISTINCT FROM "+(want?'true':'false')+" THEN RAISE EXCEPTION 'Grant divergente: % / %',"+quote(s)+","+quote(role)+"; END IF;";
export function compor({m,oficial,dev,view,estrutura,pos,catalogoPermissoes}){
 assert.equal(m.view.length,1);assert.equal(hash(view.def),m.view[0].hash);
 assert.ok(view.reloptions.includes('security_invoker=true'));
 const plan=plano(m,oficial,dev), ddl=corpo(estrutura), post=corpo(pos), catalogo=corpo(catalogoPermissoes);
 const marker='-- Fase 2: constraints locais';
 const cut=ddl.indexOf(marker);assert.ok(cut>0);assert.equal(ddl.split(marker).length,2);
 const install=plan.filter(x=>x.decisao!=='preservar-oficial');
 const statements=install.flatMap(x=>[x.def.trimEnd().replace(/;$/,'')+';',...(x.situacao==='nova'?[revoke(x.assinatura)]:[])]);
 const guards=m.oficial.map(x=>"IF md5(pg_get_functiondef(to_regprocedure("+quote(x.assinatura)+"))) IS DISTINCT FROM "+quote(x.hash)+" THEN RAISE EXCEPTION 'Base oficial divergente: %',"+quote(x.assinatura)+"; END IF;");
 const absent=m.delta.filter(x=>x.situacao==='nova').map(x=>"IF to_regprocedure("+quote(x.assinatura)+") IS NOT NULL THEN RAISE EXCEPTION 'Função nova já existe: %',"+quote(x.assinatura)+"; END IF;");
 const officialGrants=m.oficial.flatMap(x=>['anon','authenticated','service_role'].map(r=>check(x.assinatura,r,x[r==='service_role'?'service':r])));
 const preserved=plan.filter(x=>x.decisao==='preservar-oficial').map(x=>"IF md5(pg_get_functiondef(to_regprocedure("+quote(x.assinatura)+"))) IS DISTINCT FROM "+quote(hash(x.def))+" THEN RAISE EXCEPTION 'Função oficial não preservada: %',"+quote(x.assinatura)+"; END IF;");
 return [
 '-- ENSAIO INTEGRAL V7 — BLOQUEADO. NÃO É MIGRAÇÃO OFICIAL. SEM DADOS DE TESTE OU GRANTS NOVOS.',
 'BEGIN;', "SET LOCAL lock_timeout='3s';", "SET LOCAL statement_timeout='120s';",
 "DO $local$ BEGIN IF current_database()<>'bigmais_ensaio' OR (inet_server_addr() IS NOT NULL AND inet_server_addr() NOT IN ('127.0.0.1'::inet,'::1'::inet)) OR current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Somente clone local isolado'; END IF;",
 ...guards,...absent,...officialGrants,'END $local$;',
 ddl.slice(0,cut),
 'SET LOCAL check_function_bodies=off;',...statements,
 'CREATE VIEW bigmais_exp.producao_identidades_separacao_v1 WITH (security_invoker=true) AS '+view.def.trimEnd().replace(/;$/,'')+';',
 'REVOKE ALL ON bigmais_exp.producao_identidades_separacao_v1 FROM PUBLIC,anon,authenticated,service_role;',
 'SET LOCAL check_function_bodies=on;',...statements,
 ddl.slice(cut),catalogo,post,
 'DO $verify$ BEGIN',...officialGrants,...preserved,
 "IF bigmais_exp.producao_piloto_real_ativo() IS DISTINCT FROM false THEN RAISE EXCEPTION 'Modo operacional habilitado'; END IF;",
 "IF (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('bigmais_exp','bigmais_consulta_privada') AND NOT t.tgisinternal)<>40 THEN RAISE EXCEPTION 'Total de gatilhos divergente'; END IF;",
 'END $verify$;', 'ROLLBACK;', ''
 ].join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [official,dev,view,out]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok([official,dev,view,out].every(p=>p&&isAbsolute(p)&&resolve(p)!==root&&!resolve(p).startsWith(root+sep)),'Use somente arquivos privados externos ao repositório');
 assert.equal(new Set([official,dev,view,out].map(p=>resolve(p))).size,4);
 const ler=p=>readFileSync(resolve(root,p),'utf8'),priv=p=>JSON.parse(readFileSync(p,'utf8'));
 const m=JSON.parse(ler('docs/liberacao/manifesto-reconciliacao-2026-12-12.json'));
 const sql=compor({m,oficial:priv(official),dev:priv(dev),view:priv(view),estrutura:ler('docs/liberacao/ensaio-estrutura-aditiva-2026-12-12.sql'),pos:ler('docs/liberacao/ensaio-pos-funcoes-2026-12-12.sql'),catalogoPermissoes:ler('docs/liberacao/ensaio-catalogo-permissoes-2026-12-12.sql')});
 writeFileSync(out,sql,{flag:'wx',mode:0o600});
 console.log('Ensaio integral gerado: 110 novas, 22 reconciliadas, 5 preservadas. Sem execução.');
}
