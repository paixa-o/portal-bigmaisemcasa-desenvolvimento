-- DEV: lojas funcionais como fonte única, identidade individual independente do portal.
DO $guard$
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.acessos_entregador_exp v ON v.auth_id=a.auth_id JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE a.perfil<>'admin' AND cardinality(e.lojas_funcionais)>0 AND NOT (e.lojas_funcionais <@ array_prepend(a.loja_id,a.lojas_adicionais) AND array_prepend(a.loja_id,a.lojas_adicionais) <@ e.lojas_funcionais)) THEN
  RAISE EXCEPTION 'Escopos divergentes: revisar antes de migrar';
 END IF;
END $guard$;
CREATE OR REPLACE FUNCTION bigmais_exp.validar_escopo_exp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE v_lojas text[]; v_status text;
BEGIN
 SELECT e.lojas_funcionais,e.status INTO v_lojas,v_status FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.auth_id=NEW.auth_id;
 IF FOUND AND NEW.perfil<>'admin' AND cardinality(v_lojas)>0 THEN
  NEW.loja_id:=v_lojas[1];
  NEW.lojas_adicionais:=ARRAY(SELECT x FROM unnest(v_lojas) x WHERE x<>v_lojas[1] ORDER BY x);
 ELSIF NEW.perfil='admin' THEN
  NEW.lojas_adicionais:=ARRAY[]::text[];
 ELSIF TG_OP='UPDATE' THEN
  IF cardinality(OLD.lojas_adicionais)>0 AND
   (NEW.perfil,NEW.loja_id,NEW.acoes,NEW.ativo) IS DISTINCT FROM (OLD.perfil,OLD.loja_id,OLD.acoes,OLD.ativo)
   THEN NEW.lojas_adicionais:=ARRAY[]::text[]; END IF;
 END IF;
 IF v_status IS NOT NULL AND v_status<>'Ativo' AND NEW.ativo THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Funcionário inativo: reative o cadastro antes do acesso ao portal';END IF;
 IF NEW.lojas_adicionais IS NULL OR cardinality(NEW.lojas_adicionais)>100 OR
  (cardinality(NEW.lojas_adicionais)>0 AND (array_ndims(NEW.lojas_adicionais) IS DISTINCT FROM 1 OR array_lower(NEW.lojas_adicionais,1) IS DISTINCT FROM 1)) OR
  array_position(NEW.lojas_adicionais,NULL::text) IS NOT NULL OR
  (SELECT count(DISTINCT x) FROM unnest(NEW.lojas_adicionais) x)<>cardinality(NEW.lojas_adicionais) OR
  EXISTS(SELECT 1 FROM unnest(NEW.lojas_adicionais) x WHERE x=NEW.loja_id OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=x)) OR
  (NEW.perfil='admin' AND cardinality(NEW.lojas_adicionais)>0)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Escopo de lojas invalido'; END IF;
 RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION bigmais_exp.sincronizar_lojas_funcionais_dev17() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_id text;v_e bigmais_exp.entregadores%ROWTYPE;v_auth uuid;
BEGIN
 IF TG_TABLE_NAME='entregadores' THEN v_id:=NEW.id; ELSE v_id:=NEW.entregador_id; END IF;
 SELECT * INTO v_e FROM bigmais_exp.entregadores WHERE id=v_id;
 SELECT auth_id INTO v_auth FROM bigmais_exp.acessos_entregador_exp WHERE entregador_id=v_id;
 IF v_auth IS NULL THEN RETURN NEW;END IF;
 IF v_e.status IS DISTINCT FROM 'Ativo' AND EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_auth AND a.perfil='admin' AND a.ativo) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Administrador ativo protegido';END IF;
 UPDATE bigmais_exp.acessos_auth_exp a SET
 loja_id=CASE WHEN a.perfil<>'admin' AND cardinality(v_e.lojas_funcionais)>0 THEN v_e.lojas_funcionais[1] ELSE a.loja_id END,
 lojas_adicionais=CASE WHEN a.perfil<>'admin' AND cardinality(v_e.lojas_funcionais)>0 THEN ARRAY(SELECT x FROM unnest(v_e.lojas_funcionais) x WHERE x<>v_e.lojas_funcionais[1] ORDER BY x) ELSE a.lojas_adicionais END,
 ativo=CASE WHEN v_e.status IS DISTINCT FROM 'Ativo' THEN false ELSE a.ativo END
 WHERE a.auth_id=v_auth AND (a.ativo AND v_e.status IS DISTINCT FROM 'Ativo' OR a.perfil<>'admin' AND cardinality(v_e.lojas_funcionais)>0 AND (a.loja_id IS DISTINCT FROM v_e.lojas_funcionais[1] OR a.lojas_adicionais IS DISTINCT FROM ARRAY(SELECT x FROM unnest(v_e.lojas_funcionais) x WHERE x<>v_e.lojas_funcionais[1] ORDER BY x)));
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION bigmais_exp.sincronizar_lojas_funcionais_dev17() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER sincronizar_lojas_funcionais_dev17 AFTER UPDATE OF lojas_funcionais,status ON bigmais_exp.entregadores FOR EACH ROW EXECUTE FUNCTION bigmais_exp.sincronizar_lojas_funcionais_dev17();
CREATE TRIGGER sincronizar_lojas_vinculo_dev17 AFTER INSERT OR UPDATE OF entregador_id ON bigmais_exp.acessos_entregador_exp FOR EACH ROW EXECUTE FUNCTION bigmais_exp.sincronizar_lojas_funcionais_dev17();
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
 IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.ativo AND NOT EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.auth_id=v_uid AND e.status IS DISTINCT FROM 'Ativo')) THEN v_tipo:='interno';
 ELSIF EXISTS(SELECT 1 FROM bigmais_exp.acessos_entregador_exp a JOIN bigmais_exp.entregadores e ON e.id=a.entregador_id WHERE a.auth_id=v_uid AND a.ativo AND e.status='Ativo')
 THEN v_tipo:='entregador';
 ELSE RETURN NULL; END IF;
 RETURN jsonb_build_object('auth_id',v_uid,'email',v_email,'tipo',v_tipo);
END $function$;
CREATE OR REPLACE VIEW bigmais_exp.producao_identidades_separacao_v1 WITH (security_invoker=true) AS WITH base AS (
         SELECT x.id AS auth_id,
            COALESCE(e.nome, u.nome) AS nome,
            ARRAY( SELECT l.id
                   FROM bigmais_exp.lojas l
                  WHERE
                        CASE
                            WHEN e.lojas_funcionais IS NOT NULL THEN l.id = ANY (e.lojas_funcionais)
                            WHEN a.ativo IS TRUE THEN bigmais_exp.loja_no_escopo_exp(a.perfil, a.loja_id, a.lojas_adicionais, (('Loja '::text || l.numero) || ' - '::text) || l.nome)
                            ELSE false
                        END
                  ORDER BY l.id) AS lojas,
            COALESCE(x.email_confirmed_at IS NOT NULL AND lower(x.email::text) ~~ '%@example.com'::text AND (x.banned_until IS NULL OR x.banned_until <= now()) AND NOT (EXISTS ( SELECT 1
                   FROM bigmais_exp.ativacoes_funcionario50 atv
                  WHERE atv.auth_id = x.id AND atv.usado_em IS NULL)) AND (a.ativo IS TRUE AND v.auth_id IS NULL OR v.ativo AND e.status = 'Ativo'::text), false) AS conta_valida,
            COALESCE(h.habilitado, false) AS habilitado
           FROM auth.users x
             LEFT JOIN bigmais_exp.acessos_auth_exp a ON a.auth_id = x.id
             LEFT JOIN bigmais_exp.usuarios u ON u.usuario_id = a.usuario_id
             LEFT JOIN bigmais_exp.acessos_entregador_exp v ON v.auth_id = x.id
             LEFT JOIN bigmais_exp.entregadores e ON e.id = v.entregador_id
             LEFT JOIN bigmais_exp.producao_habilitacoes_separador_v1 h ON h.auth_id = x.id
          WHERE a.auth_id IS NOT NULL OR v.auth_id IS NOT NULL OR h.auth_id IS NOT NULL
        )
 SELECT auth_id,
    nome,
    'separador'::text AS perfil,
    NULL::text AS loja_id,
    lojas AS lojas_adicionais,
    conta_valida AND nome IS NOT NULL AND cardinality(lojas) > 0 AS elegivel,
    habilitado,
    conta_valida AND nome IS NOT NULL AND cardinality(lojas) > 0 AND habilitado AS ativo
   FROM base;
CREATE OR REPLACE FUNCTION bigmais_exp.identidade_entrega48()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT e.id FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id
 WHERE v.auth_id=auth.uid() AND v.ativo AND e.status='Ativo';
$function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_funcionarios50()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 PERFORM bigmais_exp.ator54('consultar_usuarios');
 RETURN (SELECT coalesce(jsonb_agg(q.val||jsonb_build_object('nome_exibicao',(SELECT u.nome FROM bigmais_exp.acessos_auth_exp a JOIN bigmais_exp.usuarios u ON u.usuario_id=a.usuario_id WHERE a.auth_id=(q.val->>'auth_id')::uuid),'separador_habilitado',coalesce((SELECT h.habilitado FROM bigmais_exp.producao_habilitacoes_separador_v1 h WHERE h.auth_id=(q.val->>'auth_id')::uuid),false),'separador_ativo',coalesce((SELECT h.ativo FROM bigmais_exp.producao_identidades_separacao_v1 h WHERE h.auth_id=(q.val->>'auth_id')::uuid),false),'cpf',e.cpf,'telefone',e.telefone,'lojas',e.lojas_funcionais,'ativacao_pendente',EXISTS(SELECT 1 FROM bigmais_exp.ativacoes_funcionario50 a WHERE a.auth_id=(q.val->>'auth_id')::uuid AND a.usado_em IS NULL)) ORDER BY q.ord),'[]'::jsonb)
 FROM jsonb_array_elements(public.bigmais_exp_funcionarios48()) WITH ORDINALITY q(val,ord) LEFT JOIN bigmais_exp.entregadores e ON e.id=q.val->>'entregador_id');
END $function$;
-- Ação específica para a habilitação no editor de funcionários; também permite configurar antes do primeiro acesso.
CREATE OR REPLACE FUNCTION public.bigmais_exp_separador_cadastro_dev17(p_entregador_id text,p_habilitado boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE v_uid uuid;v_status text;v_lojas text[];v_ator uuid:=auth.uid();v_sess uuid;
BEGIN
 IF NOT bigmais_exp.raiz54(v_ator) OR p_habilitado IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação restrita à gestão';END IF;
 v_sess:=nullif(auth.jwt()->>'session_id','')::uuid;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=v_sess AND s.user_id=v_ator AND (s.not_after IS NULL OR s.not_after>clock_timestamp())) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sessão inválida';END IF;
 PERFORM pg_advisory_xact_lock(902038,1);
 PERFORM pg_advisory_xact_lock(6192026,2);
 SELECT v.auth_id,e.status,e.lojas_funcionais INTO v_uid,v_status,v_lojas FROM bigmais_exp.acessos_entregador_exp v JOIN bigmais_exp.entregadores e ON e.id=v.entregador_id WHERE v.entregador_id=p_entregador_id AND v.ativo;
 IF v_uid IS NULL OR (p_habilitado AND (v_status IS DISTINCT FROM 'Ativo' OR coalesce(cardinality(v_lojas),0)=0 OR EXISTS(SELECT 1 FROM bigmais_exp.contas_teste_arquivadas_dev89 WHERE auth_id=v_uid))) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Conta individual ativa e lojas funcionais exigidas';END IF;
 INSERT INTO bigmais_exp.producao_habilitacoes_separador_v1(auth_id,habilitado,alterado_por,alterado_em,historico)
 VALUES(v_uid,p_habilitado,v_ator,clock_timestamp(),jsonb_build_array(jsonb_build_object('por',v_ator,'em',clock_timestamp(),'habilitado',p_habilitado)))
 ON CONFLICT(auth_id) DO UPDATE SET habilitado=excluded.habilitado,alterado_por=excluded.alterado_por,alterado_em=excluded.alterado_em,historico=bigmais_exp.producao_habilitacoes_separador_v1.historico||excluded.historico WHERE bigmais_exp.producao_habilitacoes_separador_v1.habilitado IS DISTINCT FROM excluded.habilitado;
 RETURN jsonb_build_object('sucesso',true,'habilitado',p_habilitado);
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_separador_cadastro_dev17(text,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_separador_cadastro_dev17(text,boolean) TO authenticated;
-- Inativação funcional não depende de tarifas legadas.
CREATE OR REPLACE FUNCTION public.bigmais_exp_situacao_funcionario_dev17(p_entregador_id text,p_revisao text,p_status text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE e bigmais_exp.entregadores%ROWTYPE;v_uid uuid;v_ator text;v_sess uuid;
BEGIN
 IF NOT bigmais_exp.raiz54(auth.uid()) OR p_status IS NULL OR p_status NOT IN ('Ativo','Inativo') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação restrita à gestão';END IF;
 v_sess:=nullif(auth.jwt()->>'session_id','')::uuid;
 IF NOT EXISTS(SELECT 1 FROM auth.sessions s WHERE s.id=v_sess AND s.user_id=auth.uid() AND (s.not_after IS NULL OR s.not_after>clock_timestamp())) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sessão inválida';END IF;
 PERFORM pg_advisory_xact_lock(902038,1);PERFORM pg_advisory_xact_lock(902028,1);
 v_ator:=bigmais_exp.ator54('editar_usuarios');PERFORM bigmais_exp.ator54('inativar_usuarios');
 SELECT * INTO e FROM bigmais_exp.entregadores WHERE id=p_entregador_id FOR UPDATE;
 IF NOT FOUND OR p_revisao IS DISTINCT FROM md5(to_jsonb(e)::text) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Cadastro alterado. Atualize a lista';END IF;
 SELECT auth_id INTO v_uid FROM bigmais_exp.acessos_entregador_exp WHERE entregador_id=e.id;
 IF v_uid=auth.uid() OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=v_uid AND a.perfil='admin') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Administrador protegido';END IF;
 UPDATE bigmais_exp.entregadores SET status=p_status WHERE id=e.id RETURNING * INTO e;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_ator,'situacaoFuncionarioDev17',e.id,p_status);
 RETURN jsonb_build_object('sucesso',true,'status',p_status,'revisao',md5(to_jsonb(e)::text));
END $fn$;
REVOKE ALL ON FUNCTION public.bigmais_exp_situacao_funcionario_dev17(text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_situacao_funcionario_dev17(text,text,text) TO authenticated;
