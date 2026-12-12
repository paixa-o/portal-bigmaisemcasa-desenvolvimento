-- Férias: confirmação independente do período e consulta de relatório autorizada.
SET LOCAL lock_timeout='3s';
DO $guard$ BEGIN
IF md5(pg_get_functiondef('bigmais_exp.colaboradores_registro_alterar_v1(uuid,uuid,text,jsonb)'::regprocedure)) IS DISTINCT FROM '9a92199e426dbc869b02eeec5a619e0a' THEN RAISE EXCEPTION 'Base divergente'; END IF;
IF md5(pg_get_functiondef('bigmais_exp.colaboradores_registro_criar_v1(text,jsonb)'::regprocedure)) IS DISTINCT FROM 'ac165025375793873b98439ee1f16454' THEN RAISE EXCEPTION 'Base divergente'; END IF;
IF md5(pg_get_functiondef('bigmais_exp.colaboradores_registros_listar_v1(text)'::regprocedure)) IS DISTINCT FROM '3be5f015507550af3cea656e1c7bd4b3' THEN RAISE EXCEPTION 'Base divergente'; END IF;
END $guard$;
ALTER TABLE bigmais_exp.colaboradores_registros ADD COLUMN ferias_marcadas boolean NOT NULL DEFAULT false;
ALTER TABLE bigmais_exp.colaboradores_registros ADD CONSTRAINT ferias_marcadas_tipo_v1 CHECK (tipo='ferias' OR NOT ferias_marcadas);
CREATE OR REPLACE FUNCTION bigmais_exp.colaboradores_registro_alterar_v1(p_registro uuid, p_revisao uuid, p_acao text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid:=auth.uid(); r bigmais_exp.colaboradores_registros%rowtype;
 v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 pessoa text; acoes text[]; inicio_ciclo date; fim_ciclo date;
 t text; di date; df date; obs text; tit text; hi time; hf time; compartilhar boolean; freq text; ate date; acao text; u text; evento boolean; marcada boolean;
begin
 if a is null or p_registro is null or p_revisao is null or p_acao is null or p_acao not in ('editar','excluir')
 or (p_acao='editar' and (p_dados is null or jsonb_typeof(p_dados)<>'object' or length(p_dados::text)>5000))
 or (p_acao='excluir' and p_dados is not null) then raise exception using errcode='22023',message='Operação inválida.';end if;
 perform pg_advisory_xact_lock(902038,1);perform pg_advisory_xact_lock(902028,1);
 lock table bigmais_exp.acessos_entregador_exp in share mode;
 select pessoa_id into pessoa from bigmais_exp.colaboradores_registros where id=p_registro;
 if not found then raise exception using errcode='42501',message='Registro indisponível.';end if;
 perform 1 from bigmais_exp.acessos_auth_exp x where x.auth_id=a or x.auth_id in (select auth_id from bigmais_exp.acessos_entregador_exp where entregador_id=pessoa) order by x.auth_id for update;
 perform 1 from bigmais_exp.entregadores x where x.id=pessoa or x.id in (select entregador_id from bigmais_exp.acessos_entregador_exp where auth_id=a) order by x.id for update;
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=pessoa for update;
 select * into r from bigmais_exp.colaboradores_registros where id=p_registro for update;
 select * into e from bigmais_exp.entregadores where id=pessoa;
 if v.pessoa_id is null or r.id is null or e.id is null or r.loja_id is distinct from v.loja_id
 or (not bigmais_exp.raiz54(a) and not coalesce(r.loja_id=any(e.lojas_funcionais),false))
 or not bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',r.loja_id)
 or not bigmais_exp.registro_colaborador_alvo_v1(pessoa) then raise exception using errcode='42501',message='Registro não autorizado.';end if;
 select coalesce(array_agg(c.codigo),'{}') into acoes from bigmais_exp.catalogo_permissoes_exp c
 where bigmais_exp.colaboradores_pode_v1(c.codigo,r.loja_id);
 if not bigmais_exp.registro_pode_alterar_v1(r,true,acoes) then raise exception using errcode='42501',message='Registro não autorizado.';end if;
 if r.agenda_revisao is distinct from p_revisao then raise exception using errcode='40001',message='Registro alterado. Atualize antes de continuar.';end if;
 if p_acao='editar' then
 t:=p_dados->>'tipo';
 if p_dados ? 'ferias_marcadas' and jsonb_typeof(p_dados->'ferias_marcadas') is distinct from 'boolean' then raise exception using errcode='22023',message='Confirmação de férias inválida.'; end if;
 marcada:=case when t='ferias' then coalesce((p_dados->>'ferias_marcadas')::boolean,case when r.tipo='ferias' then r.ferias_marcadas else false end) else false end;di:=(p_dados->>'data_inicio')::date;df:=nullif(p_dados->>'data_fim','')::date;
 obs:=btrim(coalesce(p_dados->>'observacao',''));tit:=nullif(btrim(coalesce(p_dados->>'titulo','')),'');
 compartilhar:=coalesce((p_dados->>'compartilhar_agenda')::boolean,false);freq:=coalesce(p_dados->>'frequencia','unica');ate:=nullif(p_dados->>'repetir_ate','')::date;
 evento:=coalesce(t in ('reuniao','alinhamento','treinamento','feedback','reconhecimento','compromisso','demanda','acompanhamento'),false);
 acao:=bigmais_exp.registro_colaborador_acao_v1(t,compartilhar,true);
 if acao is null or di is null or (df is not null and df<di) or length(obs)>500 or
   (compartilhar and t not in ('reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda')) or
   freq not in ('unica','diaria','semanal','quinzenal','mensal','anual') or (not compartilhar and freq<>'unica') or
   (ate is not null and (freq='unica' or ate<di)) then raise exception using errcode='22023',message='Confira categoria, datas e frequência.';end if;
 if evento then
  if tit is null or length(tit)>120 or coalesce(p_dados->>'hora_inicio','') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' or coalesce(p_dados->>'hora_fim','') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' then raise exception using errcode='22023',message='Confira título e horários.';end if;
  hi:=nullif(p_dados->>'hora_inicio','')::time;hf:=nullif(p_dados->>'hora_fim','')::time;
  if (hi is null)<>(hf is null) or (hi is not null and coalesce(df,di)=di and hf<=hi) then raise exception using errcode='22023',message='Confira os horários.';end if;
 else
  if tit is not null or coalesce(p_dados->>'hora_inicio','')<>'' or coalesce(p_dados->>'hora_fim','')<>'' then raise exception using errcode='22023',message='Detalhes de evento não se aplicam.';end if;
 end if;

 if not coalesce(acao=any(acoes),false) or not coalesce(bigmais_exp.registro_colaborador_acao_v1(t,compartilhar,false)=any(acoes),false)
 or (compartilhar and obs<>'' and not ('gerenciar_registros_funcionais'=any(acoes) and 'consultar_registros_funcionais'=any(acoes)))
 then raise exception using errcode='42501',message='Categoria ou observação não autorizada.';end if;
 if r.ciclo_vinculo=v.criado_em then inicio_ciclo:=v.inicio_vinculo;fim_ciclo:=v.fim_vinculo;
 else select h.inicio,h.fim into inicio_ciclo,fim_ciclo from bigmais_exp.colaboradores_vinculos_historico h
 where h.pessoa_id=pessoa and h.loja_id=r.loja_id and h.criado_em=r.ciclo_vinculo order by h.encerrado_em desc limit 1;end if;
 if inicio_ciclo is null or di<inicio_ciclo or (fim_ciclo is not null and
 ((di>=fim_ciclo and di is distinct from r.data_inicio) or (df>=fim_ciclo and df is distinct from r.data_fim)))
 then raise exception using errcode='22023',message='Confira as datas do vínculo original.';end if;
 -- Exceções já registradas na agenda não podem ser deslocadas silenciosamente.
 if exists(select 1 from bigmais_exp.agenda_alteracoes_v1 z where z.registro_id=r.id) and
 (t,di,df,compartilhar,freq,ate) is distinct from (r.tipo,r.data_inicio,r.data_fim,r.compartilhar_agenda,r.frequencia,r.repetir_ate)
 then raise exception using errcode='22023',message='Este evento já tem alterações na agenda. Preserve tipo, datas e recorrência ou exclua o registro e crie outro.';end if;
 end if;
 insert into bigmais_exp.colaboradores_registros_historico_v1(registro_id,acao,anterior,criado_por) values(r.id,p_acao,to_jsonb(r),a);
 if p_acao='excluir' then
 update bigmais_exp.colaboradores_registros set excluido_em=clock_timestamp(),excluido_por=a,alterado_em=clock_timestamp(),agenda_revisao=gen_random_uuid() where id=r.id;
 else
 update bigmais_exp.colaboradores_registros set tipo=t,data_inicio=di,data_fim=df,ferias_marcadas=marcada,observacao=obs,titulo=tit,hora_inicio=hi,hora_fim=hf,
 compartilhar_agenda=compartilhar,frequencia=freq,repetir_ate=ate,alterado_em=clock_timestamp(),agenda_revisao=gen_random_uuid() where id=r.id;
 end if;
 select usuario_id into strict u from bigmais_exp.acessos_auth_exp where auth_id=a;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado)
 values(gen_random_uuid()::text,clock_timestamp(),u,p_acao||'_registro_colaborador',r.id::text,'OK');
 return jsonb_build_object('id',r.id,'pessoa',pessoa,'acao',p_acao);
end;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.colaboradores_registro_criar_v1(p_pessoa text, p_dados jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a uuid:=auth.uid(); v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 hoje date:=(now() at time zone 'America/Sao_Paulo')::date; t text; di date; df date; obs text; tit text; hi time; hf time; compartilhar boolean; freq text; ate date; acao text; rid uuid; u text; evento boolean; marcada boolean;
begin
 if a is null or p_pessoa is null or p_dados is null or jsonb_typeof(p_dados)<>'object' or length(p_dados::text)>5000 then raise exception using errcode='22023',message='Registro inválido.';end if;
 t:=p_dados->>'tipo';
 if p_dados ? 'ferias_marcadas' and jsonb_typeof(p_dados->'ferias_marcadas') is distinct from 'boolean' then raise exception using errcode='22023',message='Confirmação de férias inválida.'; end if;
 marcada:=case when t='ferias' then coalesce((p_dados->>'ferias_marcadas')::boolean,false) else false end;di:=(p_dados->>'data_inicio')::date;df:=nullif(p_dados->>'data_fim','')::date;
 obs:=btrim(coalesce(p_dados->>'observacao',''));tit:=nullif(btrim(coalesce(p_dados->>'titulo','')),'');
 compartilhar:=coalesce((p_dados->>'compartilhar_agenda')::boolean,false);freq:=coalesce(p_dados->>'frequencia','unica');ate:=nullif(p_dados->>'repetir_ate','')::date;
 evento:=coalesce(t in ('reuniao','alinhamento','treinamento','feedback','reconhecimento','compromisso','demanda','acompanhamento'),false);
 acao:=bigmais_exp.registro_colaborador_acao_v1(t,compartilhar,true);
 if acao is null or di is null or (df is not null and df<di) or length(obs)>500 or
   (compartilhar and t not in ('reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda')) or
   freq not in ('unica','diaria','semanal','quinzenal','mensal','anual') or (not compartilhar and freq<>'unica') or
   (ate is not null and (freq='unica' or ate<di)) then raise exception using errcode='22023',message='Confira categoria, datas e frequência.';end if;
 if evento then
  if tit is null or length(tit)>120 or coalesce(p_dados->>'hora_inicio','') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' or coalesce(p_dados->>'hora_fim','') !~ '^(([01][0-9]|2[0-3]):[0-5][0-9])?$' then raise exception using errcode='22023',message='Confira título e horários.';end if;
  hi:=nullif(p_dados->>'hora_inicio','')::time;hf:=nullif(p_dados->>'hora_fim','')::time;
  if (hi is null)<>(hf is null) or (hi is not null and coalesce(df,di)=di and hf<=hi) then raise exception using errcode='22023',message='Confira os horários.';end if;
 else
  if tit is not null or coalesce(p_dados->>'hora_inicio','')<>'' or coalesce(p_dados->>'hora_fim','')<>'' then raise exception using errcode='22023',message='Detalhes de evento não se aplicam.';end if;
 end if;
 perform pg_advisory_xact_lock(902038,1);perform pg_advisory_xact_lock(902028,1);
 lock table bigmais_exp.acessos_entregador_exp in share mode;
 perform 1 from bigmais_exp.acessos_auth_exp x where x.auth_id=a or x.auth_id in (select auth_id from bigmais_exp.acessos_entregador_exp where entregador_id=p_pessoa) order by x.auth_id for update;
 perform 1 from bigmais_exp.entregadores x where x.id=p_pessoa or x.id in (select entregador_id from bigmais_exp.acessos_entregador_exp where auth_id=a) order by x.id for update;
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=p_pessoa for update;
 if not found or not bigmais_exp.colaboradores_pode_v1(acao,v.loja_id) or not bigmais_exp.registro_colaborador_alvo_v1(p_pessoa) then raise exception using errcode='42501',message='Registro não autorizado.';end if;
 select * into e from bigmais_exp.entregadores where id=p_pessoa;
 if e.status is distinct from 'Ativo' or v.fim_vinculo is not null or v.inicio_vinculo>hoje or not coalesce(v.loja_id=any(e.lojas_funcionais),false) or di<v.inicio_vinculo then raise exception using errcode='42501',message='Vínculo não vigente ou data anterior ao vínculo.';end if;
 if compartilhar and obs<>'' and not bigmais_exp.colaboradores_pode_v1('gerenciar_registros_funcionais',v.loja_id) then raise exception using errcode='42501',message='Observação privada exige permissão de registros funcionais.';end if;
 insert into bigmais_exp.colaboradores_registros(pessoa_id,loja_id,ciclo_vinculo,tipo,data_inicio,data_fim,ferias_marcadas,observacao,titulo,hora_inicio,hora_fim,compartilhar_agenda,frequencia,repetir_ate,criado_por)
 values(p_pessoa,v.loja_id,v.criado_em,t,di,df,marcada,obs,tit,hi,hf,compartilhar,freq,ate,a) returning id into rid;
 select usuario_id into strict u from bigmais_exp.acessos_auth_exp where auth_id=a;
 insert into bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) values(gen_random_uuid()::text,clock_timestamp(),u,'criar_registro_colaborador',rid::text,'OK');
 return jsonb_build_object('id',rid,'pessoa',p_pessoa);
end;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.colaboradores_registros_listar_v1(p_pessoa text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v bigmais_exp.colaboradores_vinculos%rowtype; e bigmais_exp.entregadores%rowtype;
 hoje date:=(now() at time zone 'America/Sao_Paulo')::date; pode boolean; acoes text[];
begin
 select * into v from bigmais_exp.colaboradores_vinculos where pessoa_id=p_pessoa;
 if not found or not bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',v.loja_id) then raise exception using errcode='42501',message='Registros não autorizados.';end if;
 select * into e from bigmais_exp.entregadores where id=p_pessoa;
 if not found or (not bigmais_exp.raiz54(auth.uid()) and not coalesce(v.loja_id=any(e.lojas_funcionais),false)) then raise exception using errcode='42501',message='Registros não autorizados.';end if;
 pode:=bigmais_exp.registro_colaborador_alvo_v1(p_pessoa);
 select coalesce(array_agg(c.codigo order by c.codigo),'{}') into acoes from bigmais_exp.catalogo_permissoes_exp c
 where c.codigo in ('consultar_registros_funcionais','gerenciar_registros_funcionais','consultar_advertencias','registrar_advertencias','consultar_atestados','registrar_atestados','consultar_ferias_folgas','gerenciar_ferias_folgas','consultar_agenda','gerenciar_eventos')
 and bigmais_exp.colaboradores_pode_v1(c.codigo,v.loja_id)
 and (pode or c.codigo in ('consultar_agenda','consultar_ferias_folgas'));
 return jsonb_build_object('pessoa',p_pessoa,'loja',v.loja_id,'hoje',hoje,'inicio_vinculo',v.inicio_vinculo,'acoes',acoes,
 'vigente',e.status='Ativo' and v.fim_vinculo is null and v.inicio_vinculo<=hoje and coalesce(v.loja_id=any(e.lojas_funcionais),false),
 'registros',(select coalesce(jsonb_agg(to_jsonb(q) order by q.data_inicio desc,q.criado_em desc),'[]'::jsonb) from (
 select r.id,r.tipo,r.data_inicio,r.data_fim,r.ferias_marcadas,r.titulo,to_char(r.hora_inicio,'HH24:MI') hora_inicio,to_char(r.hora_fim,'HH24:MI') hora_fim,
 case when pode and (not r.compartilhar_agenda or 'consultar_registros_funcionais'=any(acoes)) then r.observacao else null end observacao,
 r.compartilhar_agenda,r.frequencia,r.repetir_ate,r.criado_em,r.ciclo_vinculo=v.criado_em ciclo_atual,
 r.alterado_em,
 bigmais_exp.registro_pode_alterar_v1(r,pode,acoes) pode_alterar,
 case when bigmais_exp.registro_pode_alterar_v1(r,pode,acoes) then r.agenda_revisao else null end revisao,
 case when r.ciclo_vinculo=v.criado_em then v.inicio_vinculo else (select min(h.inicio) from bigmais_exp.colaboradores_vinculos_historico h where h.pessoa_id=r.pessoa_id and h.loja_id=r.loja_id and h.criado_em=r.ciclo_vinculo) end inicio_edicao,
 case when r.compartilhar_agenda then (select count(*) from bigmais_exp.agenda_alteracoes_v1 a where a.registro_id=r.id) else 0 end agenda_alteracoes,
 case when r.compartilhar_agenda then (select min(a.data_ref) from bigmais_exp.agenda_alteracoes_v1 a where a.registro_id=r.id and a.escopo='serie' and a.acao='cancelar') else null end agenda_cancelada_desde
 from bigmais_exp.colaboradores_registros r where r.pessoa_id=p_pessoa and r.loja_id=v.loja_id and r.excluido_em is null
 and bigmais_exp.registro_colaborador_acao_v1(r.tipo,r.compartilhar_agenda,false)=any(acoes)
 order by r.data_inicio desc,r.criado_em desc limit 200) q));
end;
$function$;
CREATE FUNCTION bigmais_exp.colaboradores_ferias_relatorio_v1(p_pessoa text,p_loja text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE itens jsonb; lojas jsonb; hoje date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta de férias não autorizada.'; END IF;
 SELECT coalesce(jsonb_agg(l.id ORDER BY l.id),'[]'::jsonb) INTO lojas FROM bigmais_exp.lojas l
 WHERE bigmais_exp.colaboradores_pode_v1('consultar_colaboradores',l.id) AND bigmais_exp.colaboradores_pode_v1('consultar_ferias_folgas',l.id);
 IF jsonb_array_length(lojas)=0 OR (p_loja IS NOT NULL AND NOT (lojas ? p_loja)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta de férias não autorizada nesta loja.'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.inicio,q.nome,q.id),'[]'::jsonb) INTO itens FROM (
 SELECT r.id,r.pessoa_id pessoa,e.nome,e.chapa,coalesce(e.cargo_profissional,'') cargo,r.loja_id loja,
 'Loja '||l.numero||' - '||l.nome loja_rotulo,r.data_inicio inicio,coalesce(r.data_fim,r.data_inicio) fim,r.ferias_marcadas,
 (coalesce(r.data_fim,r.data_inicio)-r.data_inicio+1) dias
 FROM bigmais_exp.colaboradores_registros r JOIN bigmais_exp.entregadores e ON e.id=r.pessoa_id
 JOIN bigmais_exp.lojas l ON l.id=r.loja_id
 WHERE r.tipo='ferias' AND r.excluido_em IS NULL AND lojas ? r.loja_id
 AND (p_pessoa IS NULL OR r.pessoa_id=p_pessoa) AND (p_loja IS NULL OR r.loja_id=p_loja)
 ORDER BY r.data_inicio,e.nome,r.id LIMIT 5001) q;
 IF jsonb_array_length(itens)>5000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Muitos registros. Filtre por loja ou funcionário.'; END IF;
 RETURN jsonb_build_object('hoje',hoje,'itens',itens);
END;
$function$;
CREATE FUNCTION public.bigmais_exp_colaboradores_ferias_relatorio_v1(p_pessoa text,p_loja text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $function$
SELECT bigmais_exp.colaboradores_ferias_relatorio_v1(p_pessoa,p_loja);
$function$;
REVOKE ALL ON FUNCTION bigmais_exp.colaboradores_ferias_relatorio_v1(text,text),public.bigmais_exp_colaboradores_ferias_relatorio_v1(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION bigmais_exp.colaboradores_ferias_relatorio_v1(text,text),public.bigmais_exp_colaboradores_ferias_relatorio_v1(text,text) TO authenticated;
