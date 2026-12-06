CREATE OR REPLACE FUNCTION public.bigmais_exp_resolver_login_servidor(p_login text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_login text:=lower(btrim(p_login)); v_uid uuid; v_email text; v_tipo text;
BEGIN
 IF v_login IS NULL OR v_login !~ '^[a-z0-9][a-z0-9._@-]{0,119}$' THEN RETURN NULL; END IF;
 SELECT l.auth_id INTO v_uid FROM bigmais_exp.logins_exp l WHERE l.login=v_login;
 IF v_uid IS NULL AND v_login ~ '^[a-z0-9][a-z0-9._-]{0,63}$' THEN
  SELECT u.id INTO v_uid FROM auth.users u WHERE lower(u.email)=v_login||'@example.com'
   AND NOT EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.auth_id=u.id);
 END IF;
 IF v_uid IS NULL OR EXISTS(SELECT 1 FROM bigmais_exp.ativacoes_funcionario50 a WHERE a.auth_id=v_uid AND a.usado_em IS NULL) THEN RETURN NULL; END IF;
 SELECT u.email INTO v_email FROM auth.users u WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL AND lower(u.email) LIKE '%@example.com';
 IF v_email IS NULL THEN RETURN NULL; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.ativo) THEN v_tipo:='interno';
 ELSIF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a JOIN bigmais_exp.entregadores e ON e.id=a.entregador_id WHERE a.auth_id=v_uid AND a.ativo AND e.status='Ativo')
 AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid) THEN v_tipo:='entregador';
 ELSE RETURN NULL; END IF;
 RETURN jsonb_build_object('auth_id',v_uid,'email',v_email,'tipo',v_tipo);
END $function$
;

CREATE OR REPLACE FUNCTION public.bigmais_exp_preparar_funcionario50(p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_e bigmais_exp.entregadores%ROWTYPE;
BEGIN
 PERFORM bigmais_exp.ator54('cadastrar_usuarios');
 PERFORM bigmais_exp.alvo54(auth.uid(),NULL,p_acoes);
 PERFORM bigmais_exp.validar_funcionario50(p_chapa,p_cpf,p_telefone,p_cargo,p_lojas,p_motorista,p_ajudante);
 PERFORM bigmais_exp.texto_cadastro_exp(p_nome,160,true);
 IF p_tipo IS NULL OR p_tipo NOT IN ('nenhum','individual','operacional') OR p_acoes IS NULL OR (p_tipo<>'operacional' AND cardinality(p_acoes)<>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tipo de acesso invalido'; END IF;
 IF p_existente IS NOT NULL THEN
  PERFORM bigmais_exp.ator54('editar_usuarios');
  SELECT * INTO v_e FROM bigmais_exp.entregadores e WHERE e.id=p_existente;
  IF NOT FOUND OR p_tipo='nenhum' OR v_e.status<>'Ativo' OR md5(to_jsonb(v_e)::text) IS DISTINCT FROM p_revisao OR v_e.chapa IS DISTINCT FROM p_chapa OR v_e.nome IS DISTINCT FROM p_nome OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp v WHERE v.entregador_id=p_existente) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Funcionario indisponivel ou cadastro alterado'; END IF;
 ELSIF p_revisao IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Revisao invalida'; END IF;
 IF EXISTS(SELECT 1 FROM bigmais_exp.entregadores e WHERE e.id IS DISTINCT FROM p_existente AND (upper(btrim(e.chapa))=p_chapa OR regexp_replace(e.cpf,'[^0-9]','','g')=p_cpf)) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ou CPF ja cadastrado'; END IF;
 IF NOT bigmais_exp.raiz54(auth.uid()) AND (nullif(p_motorista,'')::numeric IS DISTINCT FROM bigmais_exp.tarifa_atuacao48(p_existente,'Motorista') OR nullif(p_ajudante,'')::numeric IS DISTINCT FROM bigmais_exp.tarifa_atuacao48(p_existente,'Ajudante')) THEN PERFORM bigmais_exp.ator_cadastro46('alterar_tarifas'); END IF;
 IF p_tipo<>'nenhum' THEN
  PERFORM public.bigmais_exp_preparar_conta46(p_login,p_nome,'atendimento',p_lojas[1],p_acoes);
  IF EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.login=lower(p_chapa)) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ja usada como login'; END IF;
 END IF;
 RETURN true;
END $function$
;

CREATE OR REPLACE FUNCTION bigmais_exp.salvar_acesso54(p_auth_id uuid, p_revisao text, p_nome text, p_perfil text, p_loja_id text, p_acoes text[], p_ativo boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET "TimeZone" TO 'UTC'
AS $function$
DECLARE v_ator text; v_old bigmais_exp.acessos_auth_exp%ROWTYPE; v_new bigmais_exp.acessos_auth_exp%ROWTYPE; v_acoes text[]; v_nome text; v_id text; v_loja text; v_existe boolean;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Use READ COMMITTED'; END IF;
 PERFORM pg_advisory_xact_lock(902038,1);
 IF bigmais_exp.raiz54(auth.uid()) THEN v_ator:=bigmais_exp.admin_cadastros_exp(); ELSE v_ator:=bigmais_exp.ator54('consultar_usuarios'); END IF;
 IF p_auth_id IS NULL OR p_ativo IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Conta ou status invalidos'; END IF;
 IF p_auth_id=auth.uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Nao altere o proprio acesso administrativo'; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=p_auth_id AND lower(u.email) LIKE '%@example.com' AND u.email_confirmed_at IS NOT NULL) OR (EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp e WHERE e.auth_id=p_auth_id) AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=p_auth_id)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Conta ficticia confirmada indisponivel para vinculo administrativo'; END IF;
 v_acoes:=bigmais_exp.validar_acoes_admin_exp(p_perfil,p_loja_id,p_acoes);
 SELECT * INTO v_old FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=p_auth_id FOR UPDATE;
 v_existe:=FOUND;
 IF NOT bigmais_exp.raiz54(auth.uid()) THEN
  IF p_perfil='admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Administrador protegido'; END IF;
  PERFORM bigmais_exp.alvo54(auth.uid(),p_auth_id,v_acoes);
  IF v_existe THEN
   IF (v_old.perfil,v_old.loja_id,ARRAY(SELECT x FROM unnest(v_old.acoes) x ORDER BY x)) IS DISTINCT FROM (p_perfil,p_loja_id,v_acoes) THEN PERFORM bigmais_exp.ator54('editar_usuarios'); END IF;
   IF v_old.ativo IS DISTINCT FROM p_ativo THEN PERFORM bigmais_exp.ator54('inativar_usuarios'); END IF;
   IF (v_old.perfil,v_old.loja_id,ARRAY(SELECT x FROM unnest(v_old.acoes) x ORDER BY x),v_old.ativo) IS NOT DISTINCT FROM (p_perfil,p_loja_id,v_acoes,p_ativo) THEN PERFORM bigmais_exp.ator54('editar_usuarios'); END IF;
  ELSE
   PERFORM bigmais_exp.ator54('cadastrar_usuarios');
   IF NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=p_auth_id AND u.email ~ '^exp-[a-f0-9]{32}@example[.]com$' AND u.raw_app_meta_data ? 'bigmais_exp_login') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Use cadastro funcional protegido'; END IF;
  END IF;
 END IF;
 IF v_existe THEN
  IF p_revisao IS NULL OR p_revisao IS DISTINCT FROM md5(to_jsonb(v_old)::text) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Acesso alterado. Atualize a lista'; END IF;
  SELECT u.nome INTO STRICT v_nome FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_old.usuario_id;
  IF p_nome IS DISTINCT FROM v_nome THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nome do cadastro legado permanece fixo nesta etapa'; END IF;
  IF v_old.ativo AND v_old.perfil='admin' AND 'gerenciar_usuarios'=ANY(v_old.acoes) AND (NOT p_ativo OR p_perfil<>'admin') AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id<>p_auth_id AND a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Ultimo administrador protegido'; END IF;
  UPDATE bigmais_exp.acessos_auth_exp a SET perfil=p_perfil,loja_id=p_loja_id,acoes=v_acoes,ativo=p_ativo WHERE a.auth_id=p_auth_id RETURNING * INTO v_new;
  IF v_old.loja_id IS NOT DISTINCT FROM v_new.loja_id AND v_old.ativo=v_new.ativo AND v_old.perfil=v_new.perfil AND v_old.lojas_adicionais IS DISTINCT FROM v_new.lojas_adicionais THEN
   UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=v_old.lojas_adicionais WHERE auth_id=p_auth_id RETURNING * INTO v_new;
  END IF;
 ELSE
  IF p_revisao IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Vinculo indisponivel. Atualize a lista'; END IF;
  v_nome:=bigmais_exp.texto_cadastro_exp(p_nome,160,true);
  v_id:='exp.auth.'||p_auth_id::text;
  SELECT 'Loja '||l.numero||' - '||l.nome INTO v_loja FROM bigmais_exp.lojas l WHERE l.id=p_loja_id;
  INSERT INTO bigmais_exp.usuarios(usuario_id,nome,cargo,lojas,atualizado_em) VALUES(v_id,v_nome,CASE p_perfil WHEN 'admin' THEN 'Admin' WHEN 'financeiro' THEN 'Financeiro' ELSE 'Assistente de Atendimento' END,coalesce(v_loja,''),clock_timestamp());
  INSERT INTO bigmais_exp.acessos_auth_exp(auth_id,usuario_id,perfil,loja_id,ativo,acoes) VALUES(p_auth_id,v_id,p_perfil,p_loja_id,p_ativo,v_acoes) RETURNING * INTO v_new;
 END IF;
 -- A auditoria guarda configuracoes de acesso, nunca credenciais.
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,CASE WHEN v_existe THEN 'editarAcessoExp' ELSE 'vincularAcessoExp' END,v_new.usuario_id,jsonb_build_object('antes',CASE WHEN v_existe THEN to_jsonb(v_old) ELSE NULL END,'depois',to_jsonb(v_new))::text);
 RETURN jsonb_build_object('sucesso',true,'auth_id',v_new.auth_id,'usuario_id',v_new.usuario_id,'ativo',v_new.ativo,'revisao',md5(to_jsonb(v_new)::text));
END $function$
;

CREATE OR REPLACE FUNCTION public.bigmais_exp_criar_funcionario50(p_auth_id uuid, p_codigo_hash text, p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_ator text; v_id text; v_conta jsonb; v_m numeric:=nullif(p_motorista,'')::numeric; v_a numeric:=nullif(p_ajudante,'')::numeric;
BEGIN
 PERFORM pg_advisory_xact_lock(902038,1); PERFORM pg_advisory_xact_lock(902028,1);
 v_ator:=bigmais_exp.ator54('cadastrar_usuarios');
 PERFORM public.bigmais_exp_preparar_funcionario50(p_login,p_nome,p_tipo,p_acoes,p_chapa,p_cpf,p_telefone,p_cargo,p_lojas,p_motorista,p_ajudante,p_existente,p_revisao);
 IF p_tipo='nenhum' THEN
  IF p_auth_id IS NOT NULL OR p_codigo_hash IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Conta inesperada'; END IF;
 ELSE
  IF p_auth_id IS NULL OR p_codigo_hash IS NULL OR p_codigo_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Ativacao invalida'; END IF;
  v_conta:=public.bigmais_exp_vincular_conta46(p_auth_id,p_login,p_nome,'atendimento',p_lojas[1],p_acoes);
  UPDATE bigmais_exp.acessos_auth_exp SET ativo=false WHERE auth_id=p_auth_id;
  UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=coalesce(p_lojas[2:cardinality(p_lojas)],ARRAY[]::text[]) WHERE auth_id=p_auth_id;
 END IF;
 IF p_existente IS NULL THEN
  v_id:='exp-func-'||gen_random_uuid()::text;
  INSERT INTO bigmais_exp.entregadores(id,nome,chapa,cpf,telefone,status,cargo_profissional,tarifa_motorista,tarifa_ajudante,lojas_funcionais,atua_motorista,atua_ajudante) VALUES(v_id,p_nome,p_chapa,p_cpf,nullif(p_telefone,''),'Ativo',p_cargo,v_m,v_a,p_lojas,v_m IS NOT NULL,v_a IS NOT NULL);
 ELSE
  v_id:=p_existente;
  UPDATE bigmais_exp.entregadores SET cpf=p_cpf,telefone=nullif(p_telefone,''),cargo_profissional=p_cargo,tarifa_motorista=v_m,tarifa_ajudante=v_a,lojas_funcionais=p_lojas,atua_motorista=v_m IS NOT NULL,atua_ajudante=v_a IS NOT NULL WHERE id=v_id;
 END IF;
 IF p_auth_id IS NOT NULL THEN
  INSERT INTO bigmais_exp.acessos_entregador_exp(auth_id,entregador_id) VALUES(p_auth_id,v_id);
  IF p_login<>lower(p_chapa) THEN INSERT INTO bigmais_exp.logins_exp(login,auth_id) VALUES(lower(p_chapa),p_auth_id); END IF;
  INSERT INTO bigmais_exp.ativacoes_funcionario50(auth_id,codigo_hash,expira_em) VALUES(p_auth_id,p_codigo_hash,clock_timestamp()+interval '48 hours');
 END IF;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'criarFuncionario50',v_id,'sucesso');
 RETURN jsonb_build_object('sucesso',true,'id',v_id,'auth_id',p_auth_id,'login',p_login);
END $function$
;

CREATE OR REPLACE FUNCTION public.bigmais_exp_usuarios_importados_dev89()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
if not bigmais_exp.raiz54(auth.uid()) then raise exception using errcode='42501',message='Consulta restrita ao administrador';end if;
return (select coalesce(jsonb_agg(jsonb_build_object('usuario_id',i.usuario_id,'nome',i.nome,'cargo',i.cargo,'lojas',array(select 'Loja '||l.numero||' - '||l.nome from bigmais_exp.lojas l where l.id=any(i.lojas) order by l.numero),'admin_preservado',i.admin_preservado,'conta_vinculada',exists(select 1 from bigmais_exp.logins_exp l join bigmais_exp.acessos_auth_exp a using(auth_id) where lower(l.login)=lower(i.usuario_id) and a.ativo)) order by i.nome),'[]'::jsonb) from bigmais_exp.usuarios_importados_dev89 i);
end $function$
;