CREATE OR REPLACE FUNCTION bigmais_exp.salvar_acesso54(p_auth_id uuid, p_revisao text, p_nome text, p_perfil text, p_loja_id text, p_acoes text[], p_ativo boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
 SET "TimeZone" TO 'UTC'
AS $function$
DECLARE v_ator text; v_old bigmais_exp.acessos_auth_exp%ROWTYPE; v_new bigmais_exp.acessos_auth_exp%ROWTYPE; v_acoes text[]; v_nome text; v_id text; v_loja text; v_existe boolean; v_importado bigmais_exp.usuarios_importados_dev89%ROWTYPE; v_login text;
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
  SELECT u.raw_app_meta_data->>'bigmais_exp_login' INTO v_login FROM auth.users u WHERE u.id=p_auth_id;
  SELECT i.* INTO v_importado FROM bigmais_exp.usuarios_importados_dev89 i WHERE lower(i.usuario_id)=v_login;
  IF FOUND THEN
   IF NOT bigmais_exp.raiz54(auth.uid()) OR v_importado.admin_preservado OR p_perfil='admin' OR p_perfil<>'atendimento' OR v_nome IS DISTINCT FROM v_importado.nome OR NOT coalesce(p_loja_id=ANY(v_importado.lojas),false) OR cardinality(v_acoes)=0 OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.usuario_id=v_importado.usuario_id) OR NOT EXISTS(SELECT 1 FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_importado.usuario_id AND u.nome=v_importado.nome AND u.cargo=v_importado.cargo) THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Vinculo de usuario importado nao autorizado.';
   END IF;
   v_id:=v_importado.usuario_id;
  ELSE
   v_id:='exp.auth.'||p_auth_id::text;
   SELECT 'Loja '||l.numero||' - '||l.nome INTO v_loja FROM bigmais_exp.lojas l WHERE l.id=p_loja_id;
   INSERT INTO bigmais_exp.usuarios(usuario_id,nome,cargo,lojas,atualizado_em) VALUES(v_id,v_nome,CASE p_perfil WHEN 'admin' THEN 'Admin' WHEN 'financeiro' THEN 'Financeiro' ELSE 'Assistente de Atendimento' END,coalesce(v_loja,''),clock_timestamp());
  END IF;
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
DECLARE v_ator text; v_id text; v_conta jsonb; v_nome_acesso text; v_m numeric:=nullif(p_motorista,'')::numeric; v_a numeric:=nullif(p_ajudante,'')::numeric;
BEGIN
 PERFORM pg_advisory_xact_lock(902038,1); PERFORM pg_advisory_xact_lock(902028,1);
 v_ator:=bigmais_exp.ator54('cadastrar_usuarios');
 PERFORM public.bigmais_exp_preparar_funcionario50(p_login,p_nome,p_tipo,p_acoes,p_chapa,p_cpf,p_telefone,p_cargo,p_lojas,p_motorista,p_ajudante,p_existente,p_revisao);
 IF p_tipo='nenhum' THEN
  IF p_auth_id IS NOT NULL OR p_codigo_hash IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Conta inesperada'; END IF;
 ELSE
  IF p_auth_id IS NULL OR p_codigo_hash IS NULL OR p_codigo_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Ativacao invalida'; END IF;
  SELECT i.nome INTO v_nome_acesso FROM bigmais_exp.usuarios_importados_dev89 i WHERE lower(i.usuario_id)=p_login;
  v_conta:=public.bigmais_exp_vincular_conta46(p_auth_id,p_login,coalesce(v_nome_acesso,p_nome),'atendimento',p_lojas[1],p_acoes);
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
return (select coalesce(jsonb_agg(jsonb_build_object('usuario_id',i.usuario_id,'nome',i.nome,'cargo',i.cargo,'lojas',array(select 'Loja '||l.numero||' - '||l.nome from bigmais_exp.lojas l where l.id=any(i.lojas) order by l.numero),'admin_preservado',i.admin_preservado,'conta_vinculada',exists(select 1 from bigmais_exp.acessos_auth_exp a where a.usuario_id=i.usuario_id)) order by i.nome),'[]'::jsonb) from bigmais_exp.usuarios_importados_dev89 i);
end $function$
;

CREATE OR REPLACE FUNCTION public.bigmais_exp_preparar_funcionario50(p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_e bigmais_exp.entregadores%ROWTYPE; v_importado bigmais_exp.usuarios_importados_dev89%ROWTYPE;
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
  SELECT i.* INTO v_importado FROM bigmais_exp.usuarios_importados_dev89 i WHERE lower(i.usuario_id)=p_login;
  IF FOUND THEN
   IF NOT bigmais_exp.raiz54(auth.uid()) OR v_importado.admin_preservado OR p_tipo<>'operacional' OR (p_nome IS DISTINCT FROM v_importado.nome AND NOT coalesce(
     p_existente IS NOT NULL AND v_e.nome=p_nome AND v_e.chapa=p_chapa AND nullif(regexp_replace(v_e.cpf,'[^0-9]','','g'),'')=p_cpf
     AND lower(split_part(btrim(v_importado.nome),' ',1))=lower(split_part(btrim(p_nome),' ',1))
     AND lower(regexp_replace(btrim(v_importado.nome),'^.*[[:space:]]+',''))=lower(regexp_replace(btrim(p_nome),'^.*[[:space:]]+',''))
     ,false)) OR p_cargo IS DISTINCT FROM v_importado.cargo OR NOT (p_lojas <@ v_importado.lojas AND v_importado.lojas <@ p_lojas) OR cardinality(p_lojas)<>cardinality(v_importado.lojas) OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.usuario_id=v_importado.usuario_id) OR cardinality(p_acoes)=0 THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Confirme identidade, cargo, lojas originais e permissoes do usuario importado.';
   END IF;
  END IF;
  PERFORM public.bigmais_exp_preparar_conta46(p_login,p_nome,'atendimento',p_lojas[1],p_acoes);
  IF EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.login=lower(p_chapa)) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ja usada como login'; END IF;
 END IF;
 RETURN true;
END $function$
;

CREATE OR REPLACE FUNCTION bigmais_exp.notificar_modulo_r7(p_auth uuid, p_modulo text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_chave text; v_vistos jsonb; v_topico text;
BEGIN
 IF p_auth IS NULL OR p_auth IS NOT DISTINCT FROM auth.uid() OR p_modulo NOT IN ('sol','ent','min','ac') THEN RETURN; END IF;
 v_chave:=p_auth::text||':'||p_modulo;
 v_vistos:=coalesce(nullif(current_setting('bigmais.notificacoes_r7',true),''),'{}')::jsonb;
 IF v_vistos ? v_chave THEN RETURN; END IF;
 v_topico:=coalesce(current_setting('realtime.topic',true),'');
 PERFORM realtime.send(jsonb_build_object('modulo',p_modulo),'dados_alterados','bigmais-r7:'||p_auth::text,true);
 PERFORM set_config('realtime.topic',v_topico,true);
 PERFORM set_config('bigmais.notificacoes_r7',(v_vistos||jsonb_build_object(v_chave,true))::text,true);
END $function$
;

CREATE OR REPLACE FUNCTION bigmais_exp.notificar_operacao_r7()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_old jsonb; v_new jsonb; v_modulo text; v_acao text; v_id uuid;
BEGIN
 IF TG_OP='UPDATE' AND OLD IS NOT DISTINCT FROM NEW THEN RETURN NULL; END IF;
 IF TG_OP<>'INSERT' THEN v_old:=to_jsonb(OLD); END IF;
 IF TG_OP<>'DELETE' THEN v_new:=to_jsonb(NEW); END IF;
 IF TG_TABLE_NAME IN ('solicitacoes','lancamentos_entregas') THEN
  v_modulo:=CASE TG_TABLE_NAME WHEN 'solicitacoes' THEN 'sol' ELSE 'ent' END;
  v_acao:=CASE v_modulo WHEN 'sol' THEN 'consultar' ELSE 'consultar_entregas' END;
  FOR v_id IN SELECT a.auth_id FROM bigmais_exp.acessos_auth_exp a WHERE a.ativo AND v_acao=ANY(a.acoes) AND (
    (v_old->>'loja' IS NOT NULL AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,v_old->>'loja')) OR
    (v_new->>'loja' IS NOT NULL AND bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,v_new->>'loja')))
  LOOP PERFORM bigmais_exp.notificar_modulo_r7(v_id,v_modulo); END LOOP;
  IF v_modulo='ent' THEN
   FOR v_id IN SELECT DISTINCT a.auth_id FROM bigmais_exp.acessos_entregador_exp a JOIN bigmais_exp.entregadores e ON e.id=a.entregador_id WHERE a.ativo AND e.status='Ativo' AND a.entregador_id IN (v_old->>'entregador_id',v_new->>'entregador_id')
   LOOP PERFORM bigmais_exp.notificar_modulo_r7(v_id,'min'); END LOOP;
  END IF;
 ELSE
  FOR v_id IN SELECT a.auth_id FROM bigmais_exp.acessos_auth_exp a WHERE a.ativo AND (
    (TG_TABLE_NAME='lojas' AND 'consultar_lojas'=ANY(a.acoes)) OR
    (TG_TABLE_NAME='entregadores' AND a.acoes && ARRAY['consultar_entregadores','consultar_usuarios']::text[]) OR
    (TG_TABLE_NAME='modelos_perfil_exp' AND a.acoes && ARRAY['gerenciar_perfis','consultar_usuarios']::text[]) OR
    (TG_TABLE_NAME='solicitacoes_reset_senha' AND 'redefinir_senhas'=ANY(a.acoes) AND 'consultar_usuarios'=ANY(a.acoes)) OR
    (TG_TABLE_NAME IN ('acessos_auth_exp','acessos_entregador_exp','usuarios','usuarios_importados_dev89','ativacoes_funcionario50') AND 'consultar_usuarios'=ANY(a.acoes))
  ) AND NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE NOT bigmais_exp.loja_no_escopo_exp(a.perfil,a.loja_id,a.lojas_adicionais,'Loja '||l.numero||' - '||l.nome))
  LOOP PERFORM bigmais_exp.notificar_modulo_r7(v_id,'ac'); END LOOP;
 END IF;
 RETURN NULL;
EXCEPTION WHEN OTHERS THEN
 RAISE WARNING 'Notificacao Bigmais r7 indisponivel: %',SQLSTATE;
 RETURN NULL;
END $function$
;
REVOKE ALL ON FUNCTION bigmais_exp.notificar_modulo_r7(uuid,text),bigmais_exp.notificar_operacao_r7() FROM PUBLIC,anon,authenticated,service_role;
CREATE POLICY bigmais_r7_receber_proprio_canal ON realtime.messages FOR SELECT TO authenticated USING (extension='broadcast' AND (select auth.uid()) IS NOT NULL AND (select realtime.topic())=('bigmais-r7:'||(select auth.uid())::text) AND topic=('bigmais-r7:'||(select auth.uid())::text));
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.solicitacoes FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.lancamentos_entregas FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.lojas FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.entregadores FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.acessos_auth_exp FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.acessos_entregador_exp FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.usuarios FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.modelos_perfil_exp FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.solicitacoes_reset_senha FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.usuarios_importados_dev89 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TRIGGER bigmais_notificar_r7 AFTER INSERT OR DELETE OR UPDATE ON bigmais_exp.ativacoes_funcionario50 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.notificar_operacao_r7();
CREATE TABLE bigmais_exp.importacao_solicitacoes_legado(id text NOT NULL,protocolo text PRIMARY KEY,tipo text NOT NULL CHECK(tipo IN ('DEV','TRC','EST')),status text NOT NULL CHECK(status IN ('Em andamento','Aguardando Financeiro','Concluída','Cancelada')),whatsapp_enviado boolean NOT NULL,data_solicitacao text NOT NULL,loja text NOT NULL,solicitante text,pedido text,cliente text,cpf text,telefone text,motivo text,observacao_endereco text,produtos_valores text,json_completo jsonb NOT NULL CHECK(jsonb_typeof(json_completo)='object'),solicitante_cancelamento text,motivo_cancelamento text);
ALTER TABLE bigmais_exp.importacao_solicitacoes_legado ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE bigmais_exp.importacao_solicitacoes_legado FROM PUBLIC,anon,authenticated,service_role;