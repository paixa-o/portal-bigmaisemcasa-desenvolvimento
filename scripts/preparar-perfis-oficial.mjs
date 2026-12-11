// Reconciliação parcial, não implanta nem altera cadastros.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
export const contratos=[
  {
    "esquema": "bigmais_exp",
    "nome": "validar_escopo_exp",
    "tipos": "",
    "hash": "c0816040d6468e4e2070c327e06940ed",
    "anon": false,
    "authenticated": false,
    "service": false
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_admin_aplicar_modelo",
    "tipos": "uuid, text, uuid, uuid",
    "hash": "7cf2fdbbc7def83d7461c3940be7c498",
    "anon": false,
    "authenticated": true,
    "service": false
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_admin_listar_acessos",
    "tipos": "",
    "hash": "4697cb0cc70479a778e31ee6013bc863",
    "anon": false,
    "authenticated": false,
    "service": false
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_admin_listar_modelos",
    "tipos": "",
    "hash": "c7c699494efc8ec734b3d6f85e5ab081",
    "anon": false,
    "authenticated": true,
    "service": false
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_funcionarios48",
    "tipos": "",
    "hash": "e6274ad436ef8eace2a45ad4d11e5a6f",
    "anon": false,
    "authenticated": false,
    "service": false
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_funcionarios50",
    "tipos": "",
    "hash": "fad280c4df4a231a0e9e05795cfbd0e0",
    "anon": false,
    "authenticated": true,
    "service": false
  },
  {
    "esquema": "public",
    "nome": "bigmais_exp_usuarios_importados_dev89",
    "tipos": "",
    "hash": "bd3c04facde1c14021c70ccefa212a46",
    "anon": false,
    "authenticated": true,
    "service": false
  }
];
const alteracoes={
  "validar_escopo_exp": [
    [
      "BEGIN\n IF TG_OP='UPDATE' THEN\n  IF cardinality(OLD.lojas_adicionais)>0 AND\n   (NEW.perfil,NEW.loja_id,NEW.acoes,NEW.ativo) IS DISTINCT FROM (OLD.perfil,OLD.loja_id,OLD.acoes,OLD.ativo)\n   THEN NEW.lojas_adicionais:=ARRAY[]::text[]; END IF;\n END IF;\n",
      "DECLARE v_status text;\nBEGIN\n SELECT e.status INTO v_status FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.auth_id=NEW.auth_id;\n IF v_status IS NOT NULL AND v_status<>'Ativo' AND NEW.ativo THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Funcionário inativo: reative o cadastro antes do acesso ao portal';END IF;\n -- Permissões, perfil não administrativo e suspensão não alteram escopo.\n IF TG_OP='UPDATE' THEN\n  IF NEW.loja_id IS DISTINCT FROM OLD.loja_id AND NEW.lojas_adicionais IS NOT DISTINCT FROM OLD.lojas_adicionais THEN NEW.lojas_adicionais:=ARRAY[]::text[]; END IF;\n END IF;\n"
    ]
  ],
  "bigmais_exp_admin_aplicar_modelo": [
    [
      "DECLARE v_ator text; v_old bigmais_exp.acessos_auth_exp%ROWTYPE; v_new bigmais_exp.acessos_auth_exp%ROWTYPE; v_modelo bigmais_exp.modelos_perfil_exp%ROWTYPE; v_nome text; v_result jsonb;\nBEGIN\n IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Use READ COMMITTED'; END IF;\n PERFORM pg_advisory_xact_lock(902038,1);\n v_ator:=bigmais_exp.ator54('gerenciar_perfis');\n PERFORM bigmais_exp.ator54('editar_usuarios');\n PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,NULL);\n IF p_auth_id IS NULL OR p_auth_id=auth.uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Conta protegida'; END IF;\n SELECT * INTO v_old FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=p_auth_id FOR UPDATE;\n IF NOT FOUND OR v_old.perfil='admin' OR NOT v_old.ativo THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Conta nao administrativa ativa exigida'; END IF;\n IF p_revisao_acesso IS DISTINCT FROM md5(to_jsonb(v_old)::text) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Acesso alterado. Atualize a lista'; END IF;\n SELECT * INTO v_modelo FROM bigmais_exp.modelos_perfil_exp m WHERE m.id=p_modelo_id FOR SHARE;\n IF NOT FOUND OR NOT v_modelo.ativo THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Modelo indisponivel'; END IF;\n IF p_revisao_modelo IS DISTINCT FROM v_modelo.revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Modelo alterado. Atualize a lista'; END IF;\n SELECT nome INTO STRICT v_nome FROM bigmais_exp.usuarios WHERE usuario_id=v_old.usuario_id;\n PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,v_modelo.acoes);\n v_result:=public.bigmais_exp_admin_salvar_acesso(p_auth_id,p_revisao_acesso,v_nome,v_modelo.base,v_old.loja_id,v_modelo.acoes,true);\n SELECT * INTO STRICT v_new FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id;\n IF v_new.lojas_adicionais IS DISTINCT FROM v_old.lojas_adicionais THEN\n  v_result:=public.bigmais_exp_admin_salvar_escopo(p_auth_id,v_result->>'revisao',v_old.lojas_adicionais);\n END IF;\n SELECT * INTO STRICT v_new FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id;\n IF v_new.loja_id IS DISTINCT FROM v_old.loja_id OR v_new.lojas_adicionais IS DISTINCT FROM v_old.lojas_adicionais OR v_new.acoes IS DISTINCT FROM v_modelo.acoes THEN RAISE EXCEPTION 'Aplicacao ou escopo divergente'; END IF;\n INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'aplicarModeloPerfilExp',v_old.usuario_id,jsonb_build_object('modelo',v_modelo.id,'revisao_modelo',v_modelo.revisao,'antes',to_jsonb(v_old),'depois',to_jsonb(v_new))::text);\n RETURN jsonb_build_object('sucesso',true,'auth_id',p_auth_id,'modelo_id',v_modelo.id,'revisao',md5(to_jsonb(v_new)::text),'acoes',v_new.acoes,'lojas_adicionais',v_new.lojas_adicionais);\n",
      "DECLARE v_ator text; a bigmais_exp.acessos_auth_exp%ROWTYPE; b bigmais_exp.acessos_auth_exp%ROWTYPE; m bigmais_exp.modelos_perfil_exp%ROWTYPE; v bigmais_exp.perfil_aplicado_dev7%ROWTYPE; extras text[]; novas text[]; nome text; res jsonb;\nBEGIN\n IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Use READ COMMITTED'; END IF;\n PERFORM pg_advisory_xact_lock(902038,1);\n v_ator:=bigmais_exp.ator54('gerenciar_perfis');PERFORM bigmais_exp.ator54('editar_usuarios');PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,NULL);\n SELECT * INTO a FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id FOR UPDATE;\n IF NOT FOUND OR a.tipo_acesso<>'operacional' OR NOT a.ativo OR p_auth_id=auth.uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Conta operacional ativa exigida';END IF;\n IF p_revisao_acesso IS DISTINCT FROM md5(to_jsonb(a)::text) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Acesso alterado. Atualize a lista'; END IF;\n SELECT * INTO m FROM bigmais_exp.modelos_perfil_exp WHERE id=p_modelo_id AND ativo AND revisao=p_revisao_modelo FOR SHARE;\n IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Modelo alterado ou inativo';END IF;\n SELECT * INTO v FROM bigmais_exp.perfil_aplicado_dev7 WHERE auth_id=p_auth_id;\n extras:=CASE WHEN v.modelo_id IS NULL THEN ARRAY[]::text[] ELSE ARRAY(SELECT x FROM unnest(a.acoes) x WHERE NOT x=ANY(v.base_acoes)) END;\n novas:=ARRAY(SELECT DISTINCT x FROM unnest(m.acoes||extras) x ORDER BY x);\n IF cardinality(novas)=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Perfil operacional sem permissões';END IF;\n SELECT u.nome INTO STRICT nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=a.usuario_id;\n PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,novas);\n res:=public.bigmais_exp_salvar_tipo_acesso_dev20(p_auth_id,p_revisao_acesso,nome,m.base,a.loja_id,novas,true,m.id,m.revisao,'operacional');\n SELECT * INTO STRICT b FROM bigmais_exp.acessos_auth_exp WHERE auth_id=p_auth_id;\n IF b.loja_id IS DISTINCT FROM a.loja_id OR b.lojas_adicionais IS DISTINCT FROM a.lojas_adicionais OR b.acoes IS DISTINCT FROM novas THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Escopo divergente';END IF;\n INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'aplicarModeloPerfilExp',a.usuario_id,jsonb_build_object('modelo',m.id,'revisao_modelo',m.revisao,'antes',to_jsonb(a),'depois',to_jsonb(b))::text);\n RETURN res||jsonb_build_object('modelo_id',m.id,'acoes',b.acoes,'lojas_adicionais',b.lojas_adicionais);\n"
    ]
  ],
  "bigmais_exp_admin_listar_acessos": [
    [
      " 'contas',(SELECT coalesce(jsonb_agg(jsonb_build_object('auth_id',a.auth_id,'usuario_id',a.usuario_id,'email',CASE WHEN bigmais_exp.raiz54(auth.uid()) THEN u.email ELSE '' END,'login',coalesce((SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=a.auth_id ORDER BY l.login LIMIT 1),split_part(u.email,'@',1)),'nome',v.nome,'perfil',a.perfil,'loja_id',a.loja_id,'lojas_adicionais',a.lojas_adicionais,'ativo',a.ativo,'acoes',a.acoes,'revisao',md5(to_jsonb(a)::text),'propria',a.auth_id=auth.uid()) ORDER BY u.email),'[]'::jsonb) FROM bigmais_exp.acessos_auth_exp a JOIN auth.users u ON u.id=a.auth_id JOIN bigmais_exp.usuarios v ON v.usuario_id=a.usuario_id),",
      " 'contas',(SELECT coalesce(jsonb_agg(jsonb_build_object('auth_id',a.auth_id,'usuario_id',a.usuario_id,'email',CASE WHEN bigmais_exp.raiz54(auth.uid()) THEN u.email ELSE '' END,'login',coalesce((SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=a.auth_id ORDER BY (l.login=u.raw_app_meta_data->>'bigmais_exp_login') DESC NULLS LAST,(l.login=a.usuario_id) DESC,l.login LIMIT 1),split_part(u.email,'@',1)),'nome',v.nome,'perfil',a.perfil,'tipo_acesso',a.tipo_acesso,'loja_id',a.loja_id,'lojas_adicionais',a.lojas_adicionais,'ativo',a.ativo,'acoes',a.acoes,'revisao',md5(to_jsonb(a)::text),'propria',a.auth_id=auth.uid()) ORDER BY u.email),'[]'::jsonb) FROM bigmais_exp.acessos_auth_exp a JOIN auth.users u ON u.id=a.auth_id JOIN bigmais_exp.usuarios v ON v.usuario_id=a.usuario_id),"
    ]
  ],
  "bigmais_exp_admin_listar_modelos": [
    [
      " RETURN jsonb_build_object('modelos',(SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY lower(m.nome),m.id),'[]'::jsonb) FROM bigmais_exp.modelos_perfil_exp m),",
      " RETURN jsonb_build_object('modelos',(SELECT coalesce(jsonb_agg(to_jsonb(m)||jsonb_build_object('contas_vinculadas',(SELECT count(*) FROM bigmais_exp.perfil_aplicado_dev7 v WHERE v.modelo_id=m.id),'contas_desatualizadas',(SELECT count(*) FROM bigmais_exp.perfil_aplicado_dev7 v WHERE v.modelo_id=m.id AND v.modelo_revisao IS DISTINCT FROM m.revisao)) ORDER BY lower(m.nome),m.id),'[]'::jsonb) FROM bigmais_exp.modelos_perfil_exp m),"
    ]
  ],
  "bigmais_exp_funcionarios48": [
    [
      " (SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=v.auth_id ORDER BY l.login LIMIT 1) AS login,",
      " (SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=v.auth_id ORDER BY (l.login=(SELECT au.raw_app_meta_data->>'bigmais_exp_login' FROM auth.users au WHERE au.id=v.auth_id)) DESC NULLS LAST,(l.login=(SELECT aa.usuario_id FROM bigmais_exp.acessos_auth_exp aa WHERE aa.auth_id=v.auth_id)) DESC NULLS LAST,l.login LIMIT 1) AS login,"
    ],
    [
      " (SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=a.auth_id ORDER BY l.login LIMIT 1),true",
      " (SELECT l.login FROM bigmais_exp.logins_exp l WHERE l.auth_id=a.auth_id ORDER BY (l.login=(SELECT au.raw_app_meta_data->>'bigmais_exp_login' FROM auth.users au WHERE au.id=a.auth_id)) DESC NULLS LAST,(l.login=(SELECT aa.usuario_id FROM bigmais_exp.acessos_auth_exp aa WHERE aa.auth_id=a.auth_id)) DESC NULLS LAST,l.login LIMIT 1),true"
    ]
  ],
  "bigmais_exp_funcionarios50": [
    [
      " RETURN (SELECT coalesce(jsonb_agg(q.val||jsonb_build_object('cpf',e.cpf,'telefone',e.telefone,'lojas',e.lojas_funcionais,'ativacao_pendente',EXISTS(SELECT 1 FROM bigmais_exp.ativacoes_funcionario50 a WHERE a.auth_id=(q.val->>'auth_id')::uuid AND a.usado_em IS NULL)) ORDER BY q.ord),'[]'::jsonb)",
      " RETURN (SELECT coalesce(jsonb_agg(q.val||jsonb_build_object('tipo_acesso',coalesce((SELECT a.tipo_acesso FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=(q.val->>'auth_id')::uuid),'individual'),'nome_exibicao',(SELECT u.nome FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id WHERE a.auth_id=(q.val->>'auth_id')::uuid),'separador_habilitado',coalesce((SELECT h.habilitado FROM bigmais_exp.producao_habilitacoes_separador_v1 h WHERE h.auth_id=(q.val->>'auth_id')::uuid),false),'separador_ativo',coalesce((SELECT h.ativo FROM bigmais_exp.producao_identidades_separacao_v1 h WHERE h.auth_id=(q.val->>'auth_id')::uuid),false),'cpf',e.cpf,'telefone',e.telefone,'lojas',e.lojas_funcionais,'ativacao_pendente',EXISTS(SELECT 1 FROM bigmais_exp.ativacoes_funcionario50 a WHERE a.auth_id=(q.val->>'auth_id')::uuid AND a.usado_em IS NULL)) ORDER BY q.ord),'[]'::jsonb)"
    ]
  ],
  "bigmais_exp_usuarios_importados_dev89": [
    [
      "\nbegin\nif not bigmais_exp.raiz54(auth.uid()) then raise exception using errcode='42501',message='Consulta restrita ao administrador';end if;\nreturn (select coalesce(jsonb_agg(jsonb_build_object('usuario_id',i.usuario_id,'nome',i.nome,'cargo',i.cargo,'lojas',array(select 'Loja '||l.numero||' - '||l.nome from bigmais_exp.lojas l where l.id=any(i.lojas) order by l.numero),'admin_preservado',i.admin_preservado,'conta_vinculada',exists(select 1 from bigmais_exp.acessos_auth_exp a where a.usuario_id=i.usuario_id)) order by i.nome),'[]'::jsonb) from bigmais_exp.usuarios_importados_dev89 i);\nend $function$\n",
      "\nBEGIN\n IF NOT bigmais_exp.raiz54(auth.uid()) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta restrita ao administrador';END IF;\n RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('usuario_id',i.usuario_id,'nome',i.nome,'cargo',i.cargo,'lojas',ARRAY(SELECT 'Loja '||l.numero||' - '||l.nome FROM bigmais_exp.lojas l WHERE l.id=ANY(i.lojas) ORDER BY l.numero),'admin_preservado',i.admin_preservado,'conta_vinculada',EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.usuario_id=i.usuario_id) OR EXISTS(SELECT 1 FROM bigmais_exp.usuarios_importados_reconhecidos_dev17 r JOIN bigmais_exp.acessos_entregador_exp v ON v.auth_id=r.auth_id AND v.entregador_id=r.entregador_id JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=r.auth_id WHERE r.usuario_id=i.usuario_id),'conta_existente',EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id=l.auth_id JOIN bigmais_exp.acessos_entregador_exp v ON v.auth_id=a.auth_id WHERE l.login=lower(i.usuario_id))) ORDER BY i.nome),'[]'::jsonb) FROM bigmais_exp.usuarios_importados_dev89 i);\nEND $function$\n"
    ]
  ]
};
export function adaptar(nome,s){assert.ok(Object.hasOwn(alteracoes,nome));for(const [a,b] of alteracoes[nome]){assert.equal(s.split(a).length,2,'Contrato original divergente: '+nome);s=s.replace(a,()=>b);}return s;}
export function gerar(rows){assert.equal(rows.length,contratos.length);const blocos=contratos.map(c=>{const r=rows.find(x=>x.nome===c.nome&&x.esquema===c.esquema&&x.tipos===c.tipos);assert.ok(r);for(const k of ['hash','anon','authenticated','service'])assert.equal(r[k],c[k]);assert.equal(createHash('md5').update(r.def).digest('hex'),c.hash);const sig=c.esquema+'.'+c.nome+'('+c.tipos+')';return {guard:"IF md5(pg_get_functiondef(to_regprocedure('"+sig+"'))) IS DISTINCT FROM '"+c.hash+"' THEN RAISE EXCEPTION 'Base divergente'; END IF;",sql:[adaptar(c.nome,r.def).trimEnd()+';','REVOKE ALL ON FUNCTION '+sig+' FROM PUBLIC,anon,authenticated,service_role;',...(c.authenticated?['GRANT EXECUTE ON FUNCTION '+sig+' TO authenticated;']:[]),...(c.service?['GRANT EXECUTE ON FUNCTION '+sig+' TO service_role;']:[])]};});return ['-- ENSAIO PARCIAL. NÃO PUBLICAR.','BEGIN;', "DO $guard$ BEGIN IF current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Ensaio não confirmado'; END IF;",...blocos.map(x=>x.guard),'END $guard$;',...blocos.flatMap(x=>x.sql),'ROLLBACK;',''].join('\n');}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const [input,output]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));assert.ok([input,output].every(p=>p&&isAbsolute(p)&&resolve(p)!==root&&!resolve(p).startsWith(root+sep)),'Caminhos privados fora do repositório');writeFileSync(output,gerar(JSON.parse(readFileSync(input,'utf8'))),{flag:'wx',mode:0o600});console.log('Ensaio gerado; sem conexão.');}
