-- Finalidades do cadastro funcional, independentes da autorização de acesso.
create function bigmais_exp.funcionario_finalidades_v1(p_pessoa text)
returns text[] language sql stable security invoker set search_path = '' as $$
  select array_remove(array[
    case when exists(select 1 from bigmais_exp.colaboradores_vinculos v where v.pessoa_id=e.id
      and (v.fim_vinculo is null or v.fim_vinculo >= (now() at time zone 'America/Sao_Paulo')::date))
      then 'setor' end,
    case when exists(select 1 from bigmais_exp.acessos_entregador_exp v
      join bigmais_exp.acessos_auth_exp a on a.auth_id=v.auth_id
      where v.entregador_id=e.id and a.tipo_acesso in ('operacional','admin'))
      then 'usuario' end,
    case when exists(select 1 from bigmais_exp.acessos_entregador_exp v
      join bigmais_exp.acessos_auth_exp a on a.auth_id=v.auth_id
      where v.entregador_id=e.id and a.tipo_acesso='individual')
      then 'consulta' end,
    case when coalesce(e.atua_motorista,coalesce(e.tarifa_motorista>0,false) or coalesce(e.funcao='Motorista' and e.tarifa>0,false))
      then 'motorista' end,
    case when coalesce(e.atua_ajudante,coalesce(e.tarifa_ajudante>0,false) or coalesce(e.funcao='Ajudante' and e.tarifa>0,false))
      then 'ajudante' end,
    case when exists(select 1 from bigmais_exp.acessos_entregador_exp v
      join bigmais_exp.producao_habilitacoes_separador_v1 h on h.auth_id=v.auth_id and h.habilitado
      where v.entregador_id=e.id) then 'separacao' end
  ]::text[],null::text)
  from bigmais_exp.entregadores e where e.id=p_pessoa;
$$;

create function bigmais_exp.funcionario_exigir_finalidade_v1(p_pessoa text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if exists(select 1 from bigmais_exp.entregadores e where e.id=p_pessoa and e.status='Ativo')
     and coalesce(cardinality(bigmais_exp.funcionario_finalidades_v1(p_pessoa)),0)=0 then
    raise exception using errcode='23514',message='Funcionário ativo precisa de pelo menos uma finalidade. Mantenha uma atuação ou inative o cadastro.';
  end if;
end;
$$;

-- Adiada até o fim da transação: criação de conta e vínculo ocorre em passos distintos.
-- Não intercepta a suspensão de conta ou revogação de segurança.
create function bigmais_exp.funcionario_validar_finalidade_gatilho_v1()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name='entregadores' then
    if tg_op='INSERT' then
      perform bigmais_exp.funcionario_exigir_finalidade_v1(new.id);
    elsif row(old.status,old.atua_motorista,old.atua_ajudante,old.funcao,old.tarifa,old.tarifa_motorista,old.tarifa_ajudante)
      is distinct from row(new.status,new.atua_motorista,new.atua_ajudante,new.funcao,new.tarifa,new.tarifa_motorista,new.tarifa_ajudante) then
      perform bigmais_exp.funcionario_exigir_finalidade_v1(new.id);
    end if;
  elsif tg_op='DELETE' then
    perform bigmais_exp.funcionario_exigir_finalidade_v1(old.pessoa_id);
  else
    perform bigmais_exp.funcionario_exigir_finalidade_v1(new.pessoa_id);
    if tg_op='UPDATE' and old.pessoa_id is distinct from new.pessoa_id then
      perform bigmais_exp.funcionario_exigir_finalidade_v1(old.pessoa_id);
    end if;
  end if;
  return null;
end;
$$;
lock table bigmais_exp.entregadores,bigmais_exp.colaboradores_vinculos in share row exclusive mode;
do $$
begin
  if exists(select 1 from bigmais_exp.entregadores e where e.status='Ativo' and
     coalesce(cardinality(bigmais_exp.funcionario_finalidades_v1(e.id)),0)=0) then
     raise exception 'Existem cadastros ativos sem finalidade; revisar antes de ativar a regra.';
  end if;
end $$;
create constraint trigger funcionario_finalidade_v1
after insert or update on bigmais_exp.entregadores
deferrable initially deferred for each row
execute function bigmais_exp.funcionario_validar_finalidade_gatilho_v1();
create constraint trigger colaborador_finalidade_v1
after insert or update or delete on bigmais_exp.colaboradores_vinculos
deferrable initially deferred for each row
execute function bigmais_exp.funcionario_validar_finalidade_gatilho_v1();
revoke all on function bigmais_exp.funcionario_finalidades_v1(text),
 bigmais_exp.funcionario_exigir_finalidade_v1(text),bigmais_exp.funcionario_validar_finalidade_gatilho_v1()
 from public,anon,authenticated,service_role;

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
 IF p_tipo='nenhum' AND p_motorista='' AND p_ajudante='' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Selecione pelo menos uma finalidade: consulta individual, acesso operacional, motorista ou ajudante.'; END IF;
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
     AND ((lower(split_part(btrim(v_importado.nome),' ',1))=lower(split_part(btrim(p_nome),' ',1))
     AND lower(regexp_replace(btrim(v_importado.nome),'^.*[[:space:]]+',''))=lower(regexp_replace(btrim(p_nome),'^.*[[:space:]]+',''))) OR ((position(' ' in lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')))>0 AND left(lower(regexp_replace(btrim(p_nome),'[[:space:]]+',' ','g')),length(lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')))+1)=lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g'))||' ') AND (SELECT count(*) FROM bigmais_exp.entregadores x WHERE x.status='Ativo' AND (lower(regexp_replace(btrim(x.nome),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')) OR (position(' ' in lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')))>0 AND left(lower(regexp_replace(btrim(x.nome),'[[:space:]]+',' ','g')),length(lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')))+1)=lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g'))||' ')))=1))
     ,false)) OR p_cargo IS DISTINCT FROM v_importado.cargo OR NOT (p_lojas <@ v_importado.lojas AND v_importado.lojas <@ p_lojas) OR cardinality(p_lojas)<>cardinality(v_importado.lojas) OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.usuario_id=v_importado.usuario_id) OR cardinality(p_acoes)=0 THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Confirme identidade, cargo, lojas originais e permissoes do usuario importado.';
   END IF;
  END IF;
  PERFORM public.bigmais_exp_preparar_conta46(p_login,p_nome,'atendimento',p_lojas[1],p_acoes);
  IF EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.login=lower(p_chapa)) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ja usada como login'; END IF;
 END IF;
 RETURN true;
END $function$;

CREATE OR REPLACE FUNCTION public.bigmais_exp_preparar_funcionario608(p_login text, p_nome text, p_tipo text, p_acoes text[], p_chapa text, p_cpf text, p_telefone text, p_cargo text, p_lojas text[], p_motorista text, p_ajudante text, p_existente text, p_revisao text, p_nome_exibicao text)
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
 IF p_tipo='operacional' THEN
  PERFORM bigmais_exp.texto_cadastro_exp(p_nome_exibicao,160,true);
 ELSIF coalesce(p_nome_exibicao,'')<>'' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nome de exibicao exige acesso operacional';
 END IF;
 IF p_tipo IS NULL OR p_tipo NOT IN ('nenhum','individual','operacional') OR p_acoes IS NULL OR (p_tipo<>'operacional' AND cardinality(p_acoes)<>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tipo de acesso invalido'; END IF;
 IF p_tipo='nenhum' AND p_motorista='' AND p_ajudante='' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Selecione pelo menos uma finalidade: consulta individual, acesso operacional, motorista ou ajudante.'; END IF;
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
   IF NOT bigmais_exp.raiz54(auth.uid()) OR v_importado.admin_preservado OR p_tipo<>'operacional' OR EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp a WHERE a.usuario_id=v_importado.usuario_id) THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Vinculo importado nao autorizado';
   END IF;
   IF (lower(split_part(btrim(v_importado.nome),' ',1)) IS DISTINCT FROM lower(split_part(btrim(p_nome),' ',1))
     OR lower(regexp_replace(btrim(v_importado.nome),'^.*[[:space:]]+','')) IS DISTINCT FROM lower(regexp_replace(btrim(p_nome),'^.*[[:space:]]+',''))
     OR NOT (regexp_split_to_array(lower(btrim(v_importado.nome)),'[[:space:]]+') <@ regexp_split_to_array(lower(btrim(p_nome)),'[[:space:]]+'))) AND NOT coalesce(p_existente IS NOT NULL AND v_e.nome=p_nome AND v_e.chapa=p_chapa AND nullif(regexp_replace(v_e.cpf,'[^0-9]','','g'),'')=p_cpf AND ((position(' ' in lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')))>0 AND left(lower(regexp_replace(btrim(p_nome),'[[:space:]]+',' ','g')),length(lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')))+1)=lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g'))||' ') AND (SELECT count(*) FROM bigmais_exp.entregadores x WHERE x.status='Ativo' AND (lower(regexp_replace(btrim(x.nome),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')) OR (position(' ' in lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')))>0 AND left(lower(regexp_replace(btrim(x.nome),'[[:space:]]+',' ','g')),length(lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g')))+1)=lower(regexp_replace(btrim(v_importado.nome),'[[:space:]]+',' ','g'))||' ')))=1),false) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nome completo diverge do cadastro importado';
   END IF;
   IF p_cargo IS DISTINCT FROM v_importado.cargo THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cargo diverge do cadastro importado'; END IF;
   IF NOT (p_lojas <@ v_importado.lojas AND v_importado.lojas <@ p_lojas) OR cardinality(p_lojas)<>cardinality(v_importado.lojas) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Lojas divergem do cadastro importado'; END IF;
   IF cardinality(p_acoes)=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Selecione permissoes para o usuario importado'; END IF;
   IF EXISTS(SELECT 1 FROM bigmais_exp.usuarios u WHERE u.usuario_id=v_importado.usuario_id AND (u.nome IS DISTINCT FROM v_importado.nome OR u.cargo IS DISTINCT FROM v_importado.cargo)) THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Cadastro de origem divergente';
   END IF;
  END IF;
  PERFORM public.bigmais_exp_preparar_conta46(p_login,p_nome,'atendimento',p_lojas[1],p_acoes);
  IF EXISTS(SELECT 1 FROM bigmais_exp.logins_exp l WHERE l.login=lower(p_chapa)) THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Chapa ja usada como login'; END IF;
 END IF;
 RETURN true;
END $function$;

comment on function bigmais_exp.funcionario_finalidades_v1(text) is
 'Finalidades cadastradas, não autorizações. Conta vinculada pode estar suspensa ou aguardando ativação. Revogação de segurança nunca é bloqueada por esta regra.';
