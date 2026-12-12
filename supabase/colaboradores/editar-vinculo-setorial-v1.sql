-- Edição de vínculo setorial, sem alterar identidade, tarifas ou escopo funcional.
SET LOCAL lock_timeout='3s';
DO $guard$ BEGIN
IF md5(pg_get_functiondef('bigmais_exp.colaboradores_equipe_listar_v1()'::regprocedure)) IS DISTINCT FROM '73aea543abe7dabf6d00f8f9c679650a' THEN RAISE EXCEPTION 'Base divergente'; END IF;
IF md5(pg_get_functiondef('bigmais_exp.colaboradores_equipe_visual_v1()'::regprocedure)) IS DISTINCT FROM 'fff1242ed68606c7f9317b77b9304ef9' THEN RAISE EXCEPTION 'Base divergente'; END IF;
END $guard$;
CREATE FUNCTION bigmais_exp.colaboradores_editar_vinculo_v1(p_pessoa text,p_revisao text,p_loja text,p_inicio date,p_motivo text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
 a uuid:=auth.uid(); v bigmais_exp.colaboradores_vinculos%rowtype;
 e bigmais_exp.entregadores%rowtype; novo bigmais_exp.colaboradores_vinculos%rowtype;
 u text; hoje date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
 transferencia boolean;
BEGIN
 IF a IS NULL OR NOT bigmais_exp.raiz54(a) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação restrita ao administrador principal.'; END IF;
 IF p_pessoa IS NULL OR p_loja IS NULL OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$' OR p_inicio IS NULL OR p_inicio<DATE '1900-01-01' OR p_inicio>hoje OR p_motivo IS NULL OR length(btrim(p_motivo)) NOT BETWEEN 10 AND 500 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Informe uma data válida e justificativa de 10 a 500 caracteres.'; END IF;
 PERFORM pg_advisory_xact_lock(902038,1); PERFORM pg_advisory_xact_lock(902028,1);
 PERFORM 1 FROM bigmais_exp.acessos_auth_exp x WHERE x.auth_id=a FOR UPDATE;
 SELECT * INTO e FROM bigmais_exp.entregadores x WHERE x.id=p_pessoa FOR UPDATE;
 IF NOT FOUND OR e.status IS DISTINCT FROM 'Ativo' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Funcionário ativo não encontrado.'; END IF;
 SELECT * INTO v FROM bigmais_exp.colaboradores_vinculos x WHERE x.pessoa_id=p_pessoa FOR UPDATE;
 IF NOT FOUND OR NOT bigmais_exp.raiz54(a) OR NOT bigmais_exp.colaboradores_pode_v1('vincular_colaboradores',v.loja_id) OR NOT bigmais_exp.colaboradores_pode_v1('vincular_colaboradores',p_loja) OR NOT coalesce(p_loja=ANY(e.lojas_funcionais),false) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Loja ou vínculo fora das permissões do cadastro.'; END IF;
 IF md5(to_jsonb(v)::text) IS DISTINCT FROM p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Vínculo alterado. Atualize a equipe.'; END IF;
 IF v.fim_vinculo IS NOT NULL OR v.inicio_vinculo>hoje THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Somente vínculos ativos e abertos podem ser editados.'; END IF;
 transferencia:=p_loja IS DISTINCT FROM v.loja_id;
 IF transferencia THEN
  IF p_inicio<>hoje THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Transferências iniciam na data de hoje.'; END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.colaboradores_registros r WHERE r.pessoa_id=p_pessoa AND r.ciclo_vinculo=v.criado_em AND r.excluido_em IS NULL AND greatest(r.data_fim,r.data_inicio,r.repetir_ate)>=hoje) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Existem registros ou eventos vigentes/futuros. Regularize-os antes de transferir.'; END IF;
  IF EXISTS(SELECT 1 FROM bigmais_exp.colaboradores_jornadas j WHERE j.pessoa_id=p_pessoa AND j.ciclo_vinculo=v.criado_em AND j.vigencia_inicio>=hoje) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Há jornadas programadas a partir de hoje. Regularize-as antes de transferir.'; END IF;
  INSERT INTO bigmais_exp.colaboradores_vinculos_historico(pessoa_id,loja_id,inicio,fim,criado_em,criado_por,encerrado_por)
  VALUES(v.pessoa_id,v.loja_id,v.inicio_vinculo,greatest(v.inicio_vinculo,hoje-1),v.criado_em,v.criado_por,a);
  UPDATE bigmais_exp.colaboradores_vinculos SET loja_id=p_loja,inicio_vinculo=hoje,criado_em=clock_timestamp(),criado_por=a WHERE pessoa_id=p_pessoa RETURNING * INTO novo;
 ELSE
  IF p_inicio=v.inicio_vinculo THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nenhuma alteração informada.'; END IF;
  IF (p_inicio<v.inicio_vinculo AND EXISTS(SELECT 1 FROM bigmais_exp.colaboradores_vinculos_historico h WHERE h.pessoa_id=p_pessoa AND h.fim>=p_inicio))
     OR EXISTS(SELECT 1 FROM bigmais_exp.colaboradores_registros r WHERE r.pessoa_id=p_pessoa AND r.ciclo_vinculo=v.criado_em AND r.data_inicio<p_inicio)
     OR EXISTS(SELECT 1 FROM bigmais_exp.colaboradores_jornadas j WHERE j.pessoa_id=p_pessoa AND j.ciclo_vinculo=v.criado_em AND j.vigencia_inicio<p_inicio) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='A data conflita com histórico, jornadas ou registros existentes.'; END IF;
  UPDATE bigmais_exp.colaboradores_vinculos SET inicio_vinculo=p_inicio WHERE pessoa_id=p_pessoa RETURNING * INTO novo;
 END IF;
 PERFORM bigmais_exp.funcionario_exigir_finalidade_v1(p_pessoa);
 SELECT usuario_id INTO STRICT u FROM bigmais_exp.acessos_auth_exp WHERE auth_id=a;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 VALUES(gen_random_uuid()::text,clock_timestamp(),u,CASE WHEN transferencia THEN 'transferir_vinculo_colaborador' ELSE 'corrigir_inicio_vinculo_colaborador' END,p_pessoa,jsonb_build_object('antes',to_jsonb(v),'depois',to_jsonb(novo),'motivo',btrim(p_motivo))::text);
 RETURN jsonb_build_object('id',p_pessoa,'loja',novo.loja_id,'inicio',novo.inicio_vinculo,'transferencia',transferencia);
END;
$function$;
CREATE FUNCTION public.bigmais_exp_colaboradores_editar_vinculo_v1(p_pessoa text,p_revisao text,p_loja text,p_inicio date,p_motivo text)
RETURNS jsonb LANGUAGE sql SET search_path TO '' AS $function$
SELECT bigmais_exp.colaboradores_editar_vinculo_v1(p_pessoa,p_revisao,p_loja,p_inicio,p_motivo);
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.colaboradores_editar_vinculo_v1(text,text,text,date,text),public.bigmais_exp_colaboradores_editar_vinculo_v1(text,text,text,date,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION bigmais_exp.colaboradores_editar_vinculo_v1(text,text,text,date,text),public.bigmais_exp_colaboradores_editar_vinculo_v1(text,text,text,date,text) TO authenticated;
CREATE OR REPLACE FUNCTION bigmais_exp.colaboradores_equipe_listar_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
    v_ator uuid := auth.uid();
    v_admin boolean;
    v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
    if v_ator is null or not exists(select 1 from bigmais_exp.lojas l
       where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',l.id)) then
        raise exception using errcode='42501',message='Consulta de colaboradores não autorizada.';
    end if;
    v_admin := bigmais_exp.raiz54(v_ator);
    return jsonb_build_object(
        'lojas',(select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'rotulo','Loja '||l.numero||' - '||l.nome)
            order by l.numero),'[]'::jsonb) from bigmais_exp.lojas l
            where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',l.id)),
        'equipe',(select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'nome',q.nome,'cargo',q.cargo,
            'loja',q.loja,'situacao',q.situacao,'inicio',q.inicio,'fim',q.fim,'revisao',case when v_admin then q.revisao else null end,
            'historico',case when v_admin then (select coalesce(jsonb_agg(jsonb_build_object('loja',h.loja_id,'inicio',h.inicio,'fim',h.fim,'encerrado_em',h.encerrado_em) order by h.encerrado_em desc),'[]'::jsonb) from (select * from bigmais_exp.colaboradores_vinculos_historico h where h.pessoa_id=q.id order by h.encerrado_em desc limit 50) h) else '[]'::jsonb end)
            order by q.nome,q.id),'[]'::jsonb)
            from (select e.id,e.nome,coalesce(e.cargo_profissional,'') cargo,v.loja_id loja,
                e.status situacao,v.inicio_vinculo inicio,v.fim_vinculo fim,md5(to_jsonb(v)::text) revisao
                from bigmais_exp.colaboradores_vinculos v
                join bigmais_exp.entregadores e on e.id=v.pessoa_id
                where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',v.loja_id)
                  and (v_admin or v.loja_id=any(e.lojas_funcionais))
                order by e.nome,e.id limit 250) q),
        'pode_vincular',v_admin,
        'cargos',case when v_admin then (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'descricao',c.descricao) order by lower(c.nome)),'[]'::jsonb) from bigmais_exp.cargos_funcionais c where c.ativo) else '[]'::jsonb end,
        'candidatos',case when v_admin then
            (select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'nome',q.nome,'chapa',q.chapa,
             'cargo',q.cargo_profissional,'lojas',q.lojas_funcionais,'revisao',md5(to_jsonb(q)::text))
             order by q.nome,q.id),'[]'::jsonb)
             from (select e.* from bigmais_exp.entregadores e where e.status='Ativo'
                and cardinality(e.lojas_funcionais)>0
                and not exists(select 1 from bigmais_exp.colaboradores_vinculos v where v.pessoa_id=e.id)
                order by e.nome,e.id limit 250) q)
            else '[]'::jsonb end,
        'hoje',v_hoje,'limite',250);
end;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.colaboradores_equipe_visual_v1()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d jsonb; equipe jsonb;
begin
 if auth.uid() is null then raise exception using errcode='42501',message='Consulta não autorizada.';end if;
 d:=bigmais_exp.colaboradores_equipe_listar_v1();
 select coalesce(jsonb_agg(p.item || jsonb_build_object('chapa',e.chapa,'finalidades',coalesce(to_jsonb(bigmais_exp.funcionario_finalidades_v1(e.id)),'[]'::jsonb), 'lojas_edicao',case when bigmais_exp.raiz54(auth.uid()) then to_jsonb(e.lojas_funcionais) else '[]'::jsonb end,
 'entregas_historicas',case when bigmais_exp.raiz54(auth.uid()) then (select coalesce(jsonb_agg(jsonb_build_object('funcao',t.funcao,'total',t.total) order by t.funcao),'[]'::jsonb) from (select l.funcao,count(*) total from bigmais_exp.lancamentos_entregas l where l.entregador_id=e.id group by l.funcao) t) else '[]'::jsonb end) order by p.ord),'[]'::jsonb)
 into equipe from jsonb_array_elements(d->'equipe') with ordinality p(item,ord)
 join bigmais_exp.entregadores e on e.id=p.item->>'id'
 where bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',p.item->>'loja');
 return jsonb_set(d,'{equipe}',equipe);
end;
$function$;
