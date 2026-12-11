// Reconciliador privado. Não executa SQL nem publica as fontes oficiais.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
export const contratos=Object.freeze([
  {
    "nome": "identidade_entrega48",
    "esquema": "bigmais_exp",
    "tipos": "",
    "hash": "6e1d90af73f12c931b392cb841d0f487",
    "anon": false,
    "authenticated": false,
    "service": false
  },
  {
    "nome": "bigmais_exp_resolver_login_servidor",
    "esquema": "public",
    "tipos": "text",
    "hash": "e7ec48bece643193627dd09e2723ac0d",
    "anon": false,
    "authenticated": false,
    "service": true
  }
]);
const oldLogin=" IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.ativo) THEN v_tipo:='interno';\n ELSIF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a JOIN bigmais_exp.entregadores e ON e.id=a.entregador_id WHERE a.auth_id=v_uid AND a.ativo AND e.status='Ativo') AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid) THEN v_tipo:='entregador';";
const newLogin=" IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.ativo AND a.tipo_acesso IN ('operacional','admin') AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.auth_id=v_uid AND e.status IS DISTINCT FROM 'Ativo')) THEN v_tipo:='interno';\n ELSIF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a JOIN bigmais_exp.entregadores e ON e.id=a.entregador_id WHERE a.auth_id=v_uid AND a.ativo AND e.status='Ativo') AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.tipo_acesso IS DISTINCT FROM 'individual') THEN v_tipo:='entregador';";
const oldIdentity=" WHERE v.auth_id=auth.uid() AND v.ativo AND (\n EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v.auth_id AND a.ativo)\n OR (e.status='Ativo' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v.auth_id)));";
const newIdentity=" WHERE v.auth_id=auth.uid() AND v.ativo AND e.status='Ativo' AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v.auth_id AND a.tipo_acesso IS DISTINCT FROM 'individual' AND NOT a.ativo);";
function replaceExact(s,old,next){assert.equal(s.split(old).length,2,'Contrato oficial divergente');return s.replace(old,()=>next);}
export function adaptar(nome,s){
 assert.ok(s.startsWith('CREATE OR REPLACE FUNCTION '));
 if(nome==='bigmais_exp_resolver_login_servidor'){
  for(const marker of ["v_login='admin'","a.usuario_id='admin'","a.perfil='admin'","u.email_confirmed_at IS NOT NULL","a.usado_em IS NULL"])assert.ok(s.includes(marker),'Guarda de login ausente');
  return replaceExact(s,oldLogin,newLogin);
 }
 assert.equal(nome,'identidade_entrega48');
 return replaceExact(s,oldIdentity,newIdentity);
}
export function gerar(rows){
 assert.equal(rows.length,2);
 const parts=contratos.map(c=>{
 const r=rows.find(x=>x.nome===c.nome&&x.esquema===c.esquema&&x.tipos===c.tipos);assert.ok(r,'Função ausente');
 for(const k of ['hash','anon','authenticated','service'])assert.equal(r[k],c[k],'Catálogo divergente');
 assert.equal(createHash('md5').update(r.def,'utf8').digest('hex'),c.hash,'Definição adulterada');
 const sig=c.esquema+'.'+c.nome+'('+c.tipos+')';
 return ["IF md5(pg_get_functiondef(to_regprocedure("+JSON.stringify(sig).replaceAll('"',"'")+"))) IS DISTINCT FROM '"+c.hash+"' THEN RAISE EXCEPTION 'Base divergente'; END IF;",adaptar(c.nome,r.def).trimEnd()+';','REVOKE ALL ON FUNCTION '+sig+' FROM PUBLIC,anon,authenticated,service_role;',...(c.service?['GRANT EXECUTE ON FUNCTION '+sig+' TO service_role;']:[])];
 });
 return ['-- SOMENTE ENSAIO ISOLADO. NÃO PUBLICAR.','BEGIN;',"DO $guard$ BEGIN IF current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Ensaio não confirmado'; END IF;",...parts.map(p=>p[0]),'END $guard$;',...parts.flatMap(p=>p.slice(1)),'ROLLBACK;',''].join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,output]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok([input,output].every(p=>p&&isAbsolute(p)&&resolve(p)!==root&&!resolve(p).startsWith(root+sep)),'Use caminhos privados fora do repositório');
 writeFileSync(output,gerar(JSON.parse(readFileSync(input,'utf8'))),{flag:'wx',mode:0o600});
 console.log('Ensaio privado gerado; nenhuma conexão executada.');
}
