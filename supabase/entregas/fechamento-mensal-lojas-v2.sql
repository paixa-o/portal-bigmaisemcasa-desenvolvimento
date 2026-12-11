-- Fechamento mensal por loja e histórico. Preserva fechamentos globais existentes.
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';
SELECT pg_advisory_xact_lock(902038,1);
SELECT pg_advisory_xact_lock(902028,1);
DO $guard$ BEGIN
IF md5(pg_get_functiondef(to_regprocedure('bigmais_exp.proteger_competencia_exp()'))) IS DISTINCT FROM '437d4bf4cf7e39404e1e07d18205c3a4' THEN RAISE EXCEPTION 'Base divergente: proteger_competencia_exp'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_excluir_entrega(text, text)'))) IS DISTINCT FROM 'fb61f348765979f1f71e9e2f0de6b1b1' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_excluir_entrega'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_ler_entrega_edicao(text)'))) IS DISTINCT FROM '4d7f0b4ff8e7e8a9058da8a9e25665c7' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_ler_entrega_edicao'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_ler_exclusao_entrega(text)'))) IS DISTINCT FROM '0ad3037d419916d73cd5e8595c9565b6' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_ler_exclusao_entrega'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_minhas_entregas(date, date, integer, date, text)'))) IS DISTINCT FROM 'cc809867c6932d4e5fdb6a9c08ee7867' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_minhas_entregas'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_minhas_entregas_dev812(text, text, text, date, date, integer, date, text)'))) IS DISTINCT FROM '92edba21b6be116a12731da0a104ac2a' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_minhas_entregas_dev812'; END IF;
IF md5(pg_get_functiondef(to_regprocedure('public.bigmais_exp_minhas_ficticias5(text, text, text, date, date, integer, date, text)'))) IS DISTINCT FROM '14cd7b23fee66a7871e7e1ad1504b6fa' THEN RAISE EXCEPTION 'Base divergente: bigmais_exp_minhas_ficticias5'; END IF;
END $guard$;

CREATE TABLE bigmais_exp.competencias_entregas_lojas_v1(
 mes date NOT NULL CHECK(mes BETWEEN DATE '2000-01-01' AND DATE '2100-12-01' AND extract(day from mes)=1),
 loja_id text NOT NULL REFERENCES bigmais_exp.lojas(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 loja text NOT NULL,
 fechado_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 fechado_por text NOT NULL,
 total_lancamentos bigint NOT NULL CHECK(total_lancamentos>0),
 total_comissao numeric(22,2) NOT NULL CHECK(total_comissao>0),
 revisao text NOT NULL CHECK(revisao ~ '^[a-f0-9]{32}$'),
 PRIMARY KEY(mes,loja_id)
);
CREATE INDEX competencias_entregas_lojas_v1_loja_idx ON bigmais_exp.competencias_entregas_lojas_v1(loja_id,mes);
CREATE TABLE bigmais_exp.competencias_entregas_historico_v1(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 mes date NOT NULL,
 loja text,
 acao text NOT NULL CHECK(acao IN ('fechar','reabrir')),
 ocorrido_em timestamptz NOT NULL DEFAULT clock_timestamp(),
 ator text NOT NULL,
 justificativa text,
 snapshot jsonb NOT NULL,
 CHECK(acao='fechar' OR (justificativa IS NOT NULL AND char_length(btrim(justificativa)) BETWEEN 10 AND 500))
);
CREATE INDEX competencias_entregas_hist_mes_idx ON bigmais_exp.competencias_entregas_historico_v1(mes,loja,ocorrido_em DESC);
ALTER TABLE bigmais_exp.competencias_entregas_lojas_v1 ENABLE ROW LEVEL SECURITY;
ALTER TABLE bigmais_exp.competencias_entregas_historico_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON bigmais_exp.competencias_entregas_lojas_v1,bigmais_exp.competencias_entregas_historico_v1 FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION bigmais_exp.competencia_bloqueada_v1(p_data date,p_loja text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM bigmais_exp.competencias_entregas c WHERE c.mes=date_trunc('month',p_data::timestamp)::date)
 OR EXISTS(SELECT 1 FROM bigmais_exp.competencias_entregas_lojas_v1 c WHERE c.mes=date_trunc('month',p_data::timestamp)::date AND c.loja=p_loja);
$$;
REVOKE ALL ON FUNCTION bigmais_exp.competencia_bloqueada_v1(date,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION bigmais_exp.competencia_global_guard_v1() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.competencias_entregas_lojas_v1 c WHERE c.mes=NEW.mes) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Existem fechamentos por loja; conclua por loja ou reabra antes de fechar globalmente';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.competencia_global_guard_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER competencia_global_guard_v1 BEFORE INSERT OR UPDATE ON bigmais_exp.competencias_entregas FOR EACH ROW EXECUTE FUNCTION bigmais_exp.competencia_global_guard_v1();
CREATE TRIGGER competencia_loja_lock_v1 BEFORE INSERT OR UPDATE OR DELETE ON bigmais_exp.competencias_entregas_lojas_v1 FOR EACH STATEMENT EXECUTE FUNCTION bigmais_exp.lock_entregas_exp();
CREATE FUNCTION bigmais_exp.competencia_loja_guard_v1() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM bigmais_exp.competencias_entregas c WHERE c.mes=NEW.mes) OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=NEW.loja_id AND 'Loja '||l.numero||' - '||l.nome=NEW.loja) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Competência global fechada ou loja divergente'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.competencia_loja_guard_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER competencia_loja_guard_v1 BEFORE INSERT OR UPDATE ON bigmais_exp.competencias_entregas_lojas_v1 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.competencia_loja_guard_v1();
CREATE FUNCTION bigmais_exp.competencia_rotulo_loja_guard_v1() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF (NEW.nome,NEW.numero) IS DISTINCT FROM (OLD.nome,OLD.numero) AND EXISTS(SELECT 1 FROM bigmais_exp.competencias_entregas_lojas_v1 c WHERE c.loja_id=OLD.id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Loja possui competência fechada; renomeação bloqueada'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.competencia_rotulo_loja_guard_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER competencia_rotulo_lock_v1 BEFORE UPDATE OR DELETE ON bigmais_exp.lojas FOR EACH STATEMENT EXECUTE FUNCTION bigmais_exp.lock_entregas_exp();
CREATE TRIGGER competencia_rotulo_guard_v1 BEFORE UPDATE OF nome,numero ON bigmais_exp.lojas FOR EACH ROW EXECUTE FUNCTION bigmais_exp.competencia_rotulo_loja_guard_v1();
CREATE FUNCTION bigmais_exp.competencia_historico_fechar_v1() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO bigmais_exp.competencias_entregas_historico_v1(mes,loja,acao,ocorrido_em,ator,snapshot)
 VALUES(NEW.mes,to_jsonb(NEW)->>'loja','fechar',NEW.fechado_em,NEW.fechado_por,to_jsonb(NEW));
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION bigmais_exp.competencia_historico_fechar_v1() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER competencia_historico_global_v1 AFTER INSERT ON bigmais_exp.competencias_entregas FOR EACH ROW EXECUTE FUNCTION bigmais_exp.competencia_historico_fechar_v1();
CREATE TRIGGER competencia_historico_loja_v1 AFTER INSERT ON bigmais_exp.competencias_entregas_lojas_v1 FOR EACH ROW EXECUTE FUNCTION bigmais_exp.competencia_historico_fechar_v1();
-- Histórico original, sem inventar datas.
INSERT INTO bigmais_exp.competencias_entregas_historico_v1(mes,acao,ocorrido_em,ator,snapshot)
SELECT mes,'fechar',fechado_em,fechado_por,to_jsonb(c) FROM bigmais_exp.competencias_entregas c;
CREATE OR REPLACE FUNCTION bigmais_exp.proteger_competencia_exp()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF TG_OP IN ('UPDATE','DELETE') THEN
  IF bigmais_exp.competencia_bloqueada_v1(OLD.data,OLD.loja) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Competencia de origem fechada'; END IF;
 END IF;
 IF TG_OP IN ('INSERT','UPDATE') THEN
  IF bigmais_exp.competencia_bloqueada_v1(NEW.data,NEW.loja) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Competencia de destino fechada'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_excluir_entrega(p_id text, p_revisao text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_linha bigmais_exp.lancamentos_entregas%ROWTYPE; v_usuario text;
BEGIN
 IF p_id IS NULL OR length(p_id) NOT BETWEEN 1 AND 100 OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Identificador ou revisao invalida'; END IF;
 IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25000',MESSAGE='Operacao requer READ COMMITTED'; END IF;
 PERFORM pg_advisory_xact_lock(902028,1);
 SELECT * INTO v_linha FROM bigmais_exp.lancamentos_entregas x WHERE x.id=p_id AND bigmais_exp.pode_exp('consultar_entregas',x.loja) AND bigmais_exp.pode_exp('excluir_entregas',x.loja) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lancamento indisponivel ou operacao nao autorizada'; END IF;
 IF md5(to_jsonb(v_linha)::text) IS DISTINCT FROM p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Lancamento alterado. Recarregue antes de excluir'; END IF;
 IF bigmais_exp.competencia_bloqueada_v1(v_linha.data,v_linha.loja) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Competencia fechada'; END IF;
 SELECT a.usuario_id INTO STRICT v_usuario FROM bigmais_exp.acessos_auth_exp a WHERE a.auth_id=auth.uid() AND a.ativo;
 INSERT INTO bigmais_exp.entregas_excluidas(id,excluido_por,registro) VALUES(v_linha.id,v_usuario,to_jsonb(v_linha));
 DELETE FROM bigmais_exp.lancamentos_entregas x WHERE x.id=v_linha.id;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),v_usuario,'excluirLancamentoEntrega',v_linha.id,'sucesso');
 RETURN jsonb_build_object('sucesso',true,'id',v_linha.id,'arquivado',true);
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_entrega_edicao(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_linha bigmais_exp.lancamentos_entregas%ROWTYPE;
BEGIN
 SELECT * INTO v_linha FROM bigmais_exp.lancamentos_entregas x WHERE x.id=p_id AND bigmais_exp.pode_exp('consultar_entregas',x.loja) AND bigmais_exp.pode_exp('editar_entregas',x.loja);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lancamento indisponivel ou operacao nao autorizada'; END IF;
 RETURN to_jsonb(v_linha)||jsonb_build_object('revisao',md5(to_jsonb(v_linha)::text),'competenciaFechada',bigmais_exp.competencia_bloqueada_v1(v_linha.data,v_linha.loja));
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_ler_exclusao_entrega(p_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_linha bigmais_exp.lancamentos_entregas%ROWTYPE;
BEGIN
 SELECT * INTO v_linha FROM bigmais_exp.lancamentos_entregas x WHERE x.id=p_id AND bigmais_exp.pode_exp('consultar_entregas',x.loja) AND bigmais_exp.pode_exp('excluir_entregas',x.loja);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Lancamento indisponivel ou operacao nao autorizada'; END IF;
 RETURN jsonb_build_object('id',v_linha.id,'data',v_linha.data,'loja',v_linha.loja,'entregador_nome',v_linha.entregador_nome,'quantidade',v_linha.quantidade,'comissao',v_linha.valor_comissao,'revisao',md5(to_jsonb(v_linha)::text),'competenciaFechada',bigmais_exp.competencia_bloqueada_v1(v_linha.data,v_linha.loja));
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_minhas_entregas(p_inicio date, p_fim date, p_limite integer DEFAULT 25, p_cursor_data date DEFAULT NULL::date, p_cursor_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_ent bigmais_exp.entregadores%ROWTYPE; v_resultado jsonb;
BEGIN
 SELECT e.* INTO v_ent FROM bigmais_exp.entregadores e WHERE e.id=bigmais_exp.identidade_entrega48();
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta individual nao autorizada'; END IF;
 IF p_inicio IS NULL OR p_fim IS NULL OR p_inicio NOT BETWEEN DATE '2000-01-01' AND DATE '2100-12-31'
 OR p_fim NOT BETWEEN DATE '2000-01-01' AND DATE '2100-12-31' OR p_fim<p_inicio OR p_fim-p_inicio>365
 OR p_limite IS NULL OR p_limite NOT BETWEEN 1 AND 100
 OR (p_cursor_data IS NULL) IS DISTINCT FROM (p_cursor_id IS NULL)
 OR (p_cursor_data IS NOT NULL AND p_cursor_data NOT BETWEEN p_inicio AND p_fim)
 OR (p_cursor_id IS NOT NULL AND length(p_cursor_id) NOT BETWEEN 1 AND 120)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Periodo ou paginacao invalidos'; END IF;
 WITH base AS MATERIALIZED (
 SELECT x.id,x.data,x.loja,x.funcao,x.tarifa_unitaria,x.quantidade,x.valor_comissao,
 bigmais_exp.competencia_bloqueada_v1(x.data,x.loja) AS competencia_fechada
 FROM bigmais_exp.lancamentos_entregas x WHERE x.entregador_id=v_ent.id AND x.data BETWEEN p_inicio AND p_fim
 ), candidatos AS MATERIALIZED (
 SELECT b.* FROM base b WHERE p_cursor_data IS NULL OR (b.data,b.id)<(p_cursor_data,p_cursor_id) ORDER BY b.data DESC,b.id DESC LIMIT p_limite+1
 ), pagina AS MATERIALIZED (SELECT * FROM candidatos ORDER BY data DESC,id DESC LIMIT p_limite)
 SELECT jsonb_build_object('entregador',jsonb_build_object('nome',v_ent.nome,'chapa',v_ent.chapa,'funcao',coalesce(v_ent.cargo_profissional,v_ent.funcao,'Funcionário')),
 'totalLancamentos',(SELECT count(*) FROM base),'totalEntregas',(SELECT coalesce(sum(quantidade),0) FROM base),
 'totalComissao',(SELECT coalesce(sum(valor_comissao),0) FROM base),
 'registros',(SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.data DESC,p.id DESC),'[]'::jsonb) FROM pagina p),
 'proximoCursor',CASE WHEN (SELECT count(*) FROM candidatos)>p_limite THEN (SELECT jsonb_build_object('data',p.data,'id',p.id) FROM pagina p ORDER BY p.data,p.id LIMIT 1) ELSE NULL END)
 INTO v_resultado;
 RETURN v_resultado;
END $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_minhas_entregas_dev812(p_nome text, p_chapa text, p_sessao text, p_inicio date, p_fim date, p_limite integer DEFAULT 10, p_cursor_data date DEFAULT NULL::date, p_cursor_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare e bigmais_exp.entregadores%rowtype; v_sessao text; v_falhas int; v jsonb;
begin
 if p_inicio is null or p_fim is null or p_inicio<'2000-01-01' or p_fim>'2100-12-31' or p_fim<p_inicio or p_fim-p_inicio>365 or p_limite is null or p_limite not between 1 and 25 or (p_cursor_data is null) <> (p_cursor_id is null) or length(coalesce(p_cursor_id,''))>120 then raise exception using errcode='22023',message='Periodo invalido'; end if;
 if p_sessao is not null then
  if p_sessao !~ '^[a-f0-9]{64}$' or p_nome is not null or p_chapa is not null then return null; end if;
  select t.* into e from bigmais_exp.consulta_ficticia5_sessoes s join bigmais_exp.entregadores t on t.id=s.entregador_id where s.token_hash=encode(sha256(convert_to(p_sessao,'UTF8')),'hex') and s.expira>clock_timestamp();
 else
  if p_nome is null or length(p_nome) not between 1 and 120 or p_chapa is null or p_chapa !~ '^[A-Za-z0-9]{1,40}$' then return null;end if;
  if not exists(select 1 from bigmais_exp.entregadores t where t.id=p_nome and t.status='Ativo' and nullif(btrim(t.chapa),'') is not null and (t.funcao in ('Motorista','Ajudante') or t.atua_motorista or t.atua_ajudante)) then return null;end if;
  insert into bigmais_exp.consulta_ficticia5_tentativas as a(nome,janela,falhas) values('dev812:'||p_nome,clock_timestamp(),1)
  on conflict(nome) do update set janela=case when a.janela<clock_timestamp()-interval '10 minutes' then clock_timestamp() else a.janela end,falhas=case when a.janela<clock_timestamp()-interval '10 minutes' then 1 else least(a.falhas+1,6) end returning falhas into v_falhas;
  if v_falhas>5 then return null;end if;
  select t.* into e from bigmais_exp.entregadores t where t.id=p_nome and (upper(btrim(t.chapa))=upper(btrim(p_chapa)) or (btrim(t.chapa) ~ '^[0-9]+$' and btrim(p_chapa) ~ '^[0-9]+$' and ltrim(btrim(t.chapa),'0')=ltrim(btrim(p_chapa),'0'))) and t.status='Ativo' and (t.funcao in ('Motorista','Ajudante') or t.atua_motorista or t.atua_ajudante);
  if e.id is null then return null;end if;
  delete from bigmais_exp.consulta_ficticia5_tentativas where nome='dev812:'||p_nome;
  delete from bigmais_exp.consulta_ficticia5_sessoes where expira<=clock_timestamp();
  v_sessao:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  insert into bigmais_exp.consulta_ficticia5_sessoes(token_hash,entregador_id,expira) values(encode(sha256(convert_to(v_sessao,'UTF8')),'hex'),e.id,clock_timestamp()+interval '10 minutes');
 end if;
 if e.id is null or e.status<>'Ativo' or nullif(btrim(e.chapa),'') is null or not coalesce(e.funcao in ('Motorista','Ajudante') or e.atua_motorista or e.atua_ajudante,false) then return null;end if;
 with base as materialized(select x.id,x.data,x.loja,x.funcao,x.quantidade,x.valor_comissao,bigmais_exp.competencia_bloqueada_v1(x.data,x.loja) competencia_fechada from bigmais_exp.lancamentos_entregas x where x.entregador_id=e.id and x.data between p_inicio and p_fim),
 candidatos as materialized(select * from base b where p_cursor_data is null or (b.data,b.id)<(p_cursor_data,p_cursor_id) order by data desc,id desc limit p_limite+1),
 pagina as materialized(select * from candidatos order by data desc,id desc limit p_limite)
 select jsonb_build_object('entregador',jsonb_build_object('nome',e.nome),'totalLancamentos',(select count(*) from base),'totalEntregas',(select coalesce(sum(quantidade),0) from base),'totalComissao',(select coalesce(sum(valor_comissao),0) from base),'registros',(select coalesce(jsonb_agg(to_jsonb(p) order by data desc,id desc),'[]'::jsonb) from pagina p),'proximoCursor',case when (select count(*) from candidatos)>p_limite then (select jsonb_build_object('data',p.data,'id',p.id) from pagina p order by data,id limit 1) end,'sessao',v_sessao) into v;
 return v;
end $function$;
CREATE OR REPLACE FUNCTION public.bigmais_exp_minhas_ficticias5(p_nome text, p_chapa text, p_sessao text, p_inicio date, p_fim date, p_limite integer DEFAULT 25, p_cursor_data date DEFAULT NULL::date, p_cursor_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare e bigmais_exp.entregadores%rowtype; v_sessao text; v_falhas int; v jsonb;
begin
 if p_inicio is null or p_fim is null or p_inicio<'2000-01-01' or p_fim>'2100-12-31' or p_fim<p_inicio or p_fim-p_inicio>365 or p_limite is null or p_limite not between 1 and 25 or (p_cursor_data is null) <> (p_cursor_id is null) or length(coalesce(p_cursor_id,''))>120 then raise exception using errcode='22023',message='Periodo invalido'; end if;
 if p_sessao is not null then
  if p_sessao !~ '^[a-f0-9]{64}$' or p_nome is not null or p_chapa is not null then return null; end if;
  select t.* into e from bigmais_exp.consulta_ficticia5_sessoes s join bigmais_exp.entregadores t on t.id=s.entregador_id where s.token_hash=encode(sha256(convert_to(p_sessao,'UTF8')),'hex') and s.expira>clock_timestamp();
 else
  if p_nome is null or p_nome !~ '^(Entregador|Operador) fictício [0-9]+$' or length(p_nome)>80 or p_chapa is null or p_chapa !~ '^EXP[0-9]{1,12}$' then return null; end if;
  if not exists(select 1 from bigmais_exp.entregadores t where t.nome=p_nome and t.status='Ativo' and t.chapa ~ '^EXP[0-9]+$') then return null; end if;
  insert into bigmais_exp.consulta_ficticia5_tentativas as a(nome,janela,falhas) values(p_nome,clock_timestamp(),1)
  on conflict(nome) do update set janela=case when a.janela<clock_timestamp()-interval '10 minutes' then clock_timestamp() else a.janela end, falhas=case when a.janela<clock_timestamp()-interval '10 minutes' then 1 else least(a.falhas+1,9) end returning falhas into v_falhas;
  if v_falhas>8 then return null; end if;
  select t.* into e from bigmais_exp.entregadores t where t.nome=p_nome and t.chapa=p_chapa and t.status='Ativo' and t.id like 'exp-%' and (t.funcao in ('Motorista','Ajudante') or t.atua_motorista or t.atua_ajudante);
  if e.id is null then return null; end if;
  delete from bigmais_exp.consulta_ficticia5_tentativas where nome=p_nome;
  delete from bigmais_exp.consulta_ficticia5_sessoes where expira<=clock_timestamp();
  v_sessao:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  insert into bigmais_exp.consulta_ficticia5_sessoes values(encode(sha256(convert_to(v_sessao,'UTF8')),'hex'),e.id,clock_timestamp()+interval '10 minutes');
 end if;
 if e.id is null or e.status<>'Ativo' or e.nome !~ '^(Entregador|Operador) fictício [0-9]+$' or e.chapa !~ '^EXP[0-9]+$' or e.id not like 'exp-%' or not coalesce(e.funcao in ('Motorista','Ajudante') or e.atua_motorista or e.atua_ajudante,false) then return null; end if;
 with base as materialized(select x.id,x.data,x.loja,x.funcao,x.quantidade,x.valor_comissao,bigmais_exp.competencia_bloqueada_v1(x.data,x.loja) competencia_fechada from bigmais_exp.lancamentos_entregas x where x.entregador_id=e.id and x.data between p_inicio and p_fim and x.loja ~ '^Loja 90[1-8] - Experimental [1-8]$' and x.entregador_chapa=e.chapa and x.entregador_nome=e.nome),
 candidatos as materialized(select * from base b where p_cursor_data is null or (b.data,b.id)<(p_cursor_data,p_cursor_id) order by data desc,id desc limit p_limite+1),
 pagina as materialized(select * from candidatos order by data desc,id desc limit p_limite)
 select jsonb_build_object('entregador',jsonb_build_object('nome',e.nome),'totalLancamentos',(select count(*) from base),'totalEntregas',(select coalesce(sum(quantidade),0) from base),'totalComissao',(select coalesce(sum(valor_comissao),0) from base),'registros',(select coalesce(jsonb_agg(to_jsonb(p) order by data desc,id desc),'[]'::jsonb) from pagina p),'proximoCursor',case when (select count(*) from candidatos)>p_limite then (select jsonb_build_object('data',p.data,'id',p.id) from pagina p order by data,id limit 1) end,'sessao',v_sessao) into v;
 return v;
end $function$;
CREATE FUNCTION public.bigmais_exp_competencia_resumo_v2(p_mes date,p_loja text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE n bigint; q bigint; qm bigint; v numeric; rev text; falhas bigint; problemas jsonb; hist jsonb; f jsonb; global_f jsonb; parcial boolean; permitido boolean; reabrir boolean;
BEGIN
 PERFORM bigmais_exp.validar_mes_entregas_exp(p_mes);
 PERFORM bigmais_exp.ator_cadastro46('consultar_entregas',p_loja);
 IF p_loja IS NOT NULL AND NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=p_loja) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Loja inválida'; END IF;
 permitido:=CASE WHEN p_loja IS NULL THEN bigmais_exp.acao_global46('fechar_competencias') ELSE bigmais_exp.pode_exp('fechar_competencias',p_loja) END;
 SELECT to_jsonb(c) INTO global_f FROM bigmais_exp.competencias_entregas c WHERE c.mes=p_mes;
 f:=global_f;
 IF f IS NULL AND p_loja IS NOT NULL THEN SELECT to_jsonb(c) INTO f FROM bigmais_exp.competencias_entregas_lojas_v1 c WHERE c.mes=p_mes AND c.loja=p_loja; END IF;
 parcial:=p_loja IS NULL AND f IS NULL AND EXISTS(SELECT 1 FROM bigmais_exp.competencias_entregas_lojas_v1 c WHERE c.mes=p_mes);
 WITH base AS MATERIALIZED(
  SELECT x.*,array_remove(ARRAY[
   CASE WHEN x.tarifa_unitaria<=0 THEN 'Tarifa inválida' END,
   CASE WHEN (x.valor_comissao=x.tarifa_unitaria*x.quantidade) IS NOT TRUE THEN 'Comissão divergente' END,
   CASE WHEN (x.funcao IN ('Motorista','Ajudante')) IS NOT TRUE THEN 'Função inválida' END,
   CASE WHEN nullif(btrim(x.entregador_nome),'') IS NULL THEN 'Nome ausente' END,
   CASE WHEN nullif(btrim(x.entregador_chapa),'') IS NULL THEN 'Chapa ausente' END,
   CASE WHEN NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=x.loja) THEN 'Loja inválida' END
  ],NULL) motivos FROM bigmais_exp.lancamentos_entregas x WHERE x.data>=p_mes AND x.data<(p_mes+interval '1 month')::date AND (p_loja IS NULL OR x.loja=p_loja)
 )
 SELECT count(*),coalesce(sum(quantidade),0),coalesce(sum(quantidade) FILTER(WHERE funcao='Motorista'),0),coalesce(sum(valor_comissao),0),md5(string_agg((to_jsonb(base)-'motivos')::text,E'\n' ORDER BY id)),count(*) FILTER(WHERE cardinality(motivos)>0)
 INTO n,q,qm,v,rev,falhas FROM base;
 SELECT coalesce(jsonb_agg(z ORDER BY z->>'data',z->>'id'),'[]'::jsonb) INTO problemas FROM (
 SELECT jsonb_build_object('id',x.id,'data',x.data,'loja',x.loja,'nome',x.entregador_nome,'motivos',array_remove(ARRAY[
 CASE WHEN x.tarifa_unitaria<=0 THEN 'Tarifa inválida' END,CASE WHEN (x.valor_comissao=x.tarifa_unitaria*x.quantidade) IS NOT TRUE THEN 'Comissão divergente' END,CASE WHEN (x.funcao IN ('Motorista','Ajudante')) IS NOT TRUE THEN 'Função inválida' END,CASE WHEN nullif(btrim(x.entregador_nome),'') IS NULL THEN 'Nome ausente' END,CASE WHEN nullif(btrim(x.entregador_chapa),'') IS NULL THEN 'Chapa ausente' END,CASE WHEN NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=x.loja) THEN 'Loja inválida' END],NULL)) z
 FROM bigmais_exp.lancamentos_entregas x WHERE x.data>=p_mes AND x.data<(p_mes+interval '1 month')::date AND (p_loja IS NULL OR x.loja=p_loja) AND NOT coalesce(x.tarifa_unitaria>0 AND x.valor_comissao=x.tarifa_unitaria*x.quantidade AND x.funcao IN ('Motorista','Ajudante') AND nullif(btrim(x.entregador_nome),'') IS NOT NULL AND nullif(btrim(x.entregador_chapa),'') IS NOT NULL AND EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=x.loja),false)
 ORDER BY x.data,x.id LIMIT 100) a;
 SELECT coalesce(jsonb_agg(z ORDER BY z->>'ocorrido_em' DESC),'[]'::jsonb) INTO hist FROM (
 SELECT jsonb_build_object('acao',h.acao,'loja',h.loja,'ocorrido_em',h.ocorrido_em,'ator',h.ator,'justificativa',h.justificativa) z FROM bigmais_exp.competencias_entregas_historico_v1 h WHERE h.mes=p_mes AND (p_loja IS NULL OR h.loja=p_loja OR h.loja IS NULL) ORDER BY h.ocorrido_em DESC LIMIT 100) a;
 reabrir:=permitido AND bigmais_exp.raiz54(auth.uid()) AND f IS NOT NULL AND (p_loja IS NULL OR global_f IS NULL);
 RETURN jsonb_build_object('mes',p_mes,'loja',p_loja,'totalLancamentos',n,'totalEntregas',q,'totalMotoristas',qm,'totalComissao',v,'fechada',f IS NOT NULL,'global',global_f IS NOT NULL,'parcial',parcial,'integra',CASE WHEN f IS NULL THEN n>0 AND v>0 AND falhas=0 WHEN p_loja IS NOT NULL AND global_f IS NOT NULL THEN NULL ELSE f->>'revisao'=rev AND (f->>'total_lancamentos')::bigint=n AND (f->>'total_comissao')::numeric=v END,'revisao',CASE WHEN f IS NULL AND NOT parcial AND permitido AND n>0 AND v>0 AND falhas=0 THEN rev ELSE NULL END,'revisaoFechamento',CASE WHEN reabrir THEN md5(f::text) ELSE NULL END,'podeFechar',permitido AND f IS NULL AND NOT parcial AND n>0 AND v>0 AND falhas=0,'podeReabrir',reabrir,'totalInconsistencias',falhas,'inconsistencias',problemas,'historico',hist);
END $$;
CREATE FUNCTION public.bigmais_exp_competencia_acao_v2(p_mes date,p_loja text,p_acao text,p_revisao text,p_justificativa text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r jsonb; ator text; f jsonb; loja_id text;
BEGIN
 IF current_setting('transaction_isolation')<>'read committed' OR p_revisao IS NULL OR p_revisao !~ '^[a-f0-9]{32}$' OR p_acao IS NULL OR p_acao NOT IN ('fechar','reabrir') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Requisição inválida'; END IF;
 PERFORM pg_advisory_xact_lock(902038,1); PERFORM pg_advisory_xact_lock(902028,1);
 ator:=bigmais_exp.ator_cadastro46('fechar_competencias',p_loja);
 r:=public.bigmais_exp_competencia_resumo_v2(p_mes,p_loja);
 IF p_acao='fechar' THEN
  IF NOT coalesce((r->>'podeFechar')::boolean,false) OR r->>'revisao' IS DISTINCT FROM p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Conferência desatualizada ou fechamento indisponível'; END IF;
  IF p_loja IS NULL THEN PERFORM public.bigmais_exp_fechar_competencia(p_mes,p_revisao);
  ELSE
   SELECT l.id INTO STRICT loja_id FROM bigmais_exp.lojas l WHERE 'Loja '||l.numero||' - '||l.nome=p_loja;
   INSERT INTO bigmais_exp.competencias_entregas_lojas_v1(mes,loja_id,loja,fechado_por,total_lancamentos,total_comissao,revisao) VALUES(p_mes,loja_id,p_loja,ator,(r->>'totalLancamentos')::bigint,(r->>'totalComissao')::numeric,p_revisao);
  END IF;
 ELSE
  IF NOT bigmais_exp.raiz54(auth.uid()) OR NOT coalesce((r->>'podeReabrir')::boolean,false) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Reabertura exclusiva do administrador'; END IF;
  IF p_justificativa IS NULL OR char_length(btrim(p_justificativa)) NOT BETWEEN 10 AND 500 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Informe justificativa de 10 a 500 caracteres'; END IF;
  IF r->>'revisaoFechamento' IS DISTINCT FROM p_revisao THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='Fechamento alterado; confira novamente'; END IF;
  IF p_loja IS NULL THEN DELETE FROM bigmais_exp.competencias_entregas c WHERE c.mes=p_mes RETURNING to_jsonb(c) INTO f;
  ELSE DELETE FROM bigmais_exp.competencias_entregas_lojas_v1 c WHERE c.mes=p_mes AND c.loja=p_loja RETURNING to_jsonb(c) INTO f; END IF;
  IF f IS NULL THEN RAISE EXCEPTION 'Fechamento não encontrado'; END IF;
  INSERT INTO bigmais_exp.competencias_entregas_historico_v1(mes,loja,acao,ator,justificativa,snapshot) VALUES(p_mes,p_loja,'reabrir',ator,btrim(p_justificativa),f);
 END IF;
 INSERT INTO bigmais_exp.auditoria(id,data_hora,usuario_id,acao,referencia,resultado) VALUES('exp-rpc-'||gen_random_uuid()::text,clock_timestamp(),ator,'competencia_'||p_acao,to_char(p_mes,'YYYY-MM')||' · '||coalesce(p_loja,'Global'),CASE WHEN p_acao='reabrir' THEN btrim(p_justificativa) ELSE 'sucesso' END);
 RETURN public.bigmais_exp_competencia_resumo_v2(p_mes,p_loja)||jsonb_build_object('sucesso',true);
END $$;
CREATE FUNCTION public.bigmais_exp_competencia_relatorio_v2(p_mes date,p_loja text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE n int; f int;
BEGIN
 PERFORM bigmais_exp.validar_mes_entregas_exp(p_mes);
 IF auth.uid() IS NULL OR (p_loja IS NOT NULL AND NOT (bigmais_exp.pode_exp('consultar_entregas',p_loja) AND bigmais_exp.pode_exp('emitir_relatorios',p_loja))) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Relatório não autorizado'; END IF;
 SELECT count(*),count(*) FILTER(WHERE bigmais_exp.competencia_bloqueada_v1(p_mes,'Loja '||l.numero||' - '||l.nome)) INTO n,f FROM bigmais_exp.lojas l WHERE (p_loja IS NULL OR 'Loja '||l.numero||' - '||l.nome=p_loja) AND bigmais_exp.pode_exp('consultar_entregas','Loja '||l.numero||' - '||l.nome) AND bigmais_exp.pode_exp('emitir_relatorios','Loja '||l.numero||' - '||l.nome);
 IF n=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Relatório não autorizado'; END IF;
 RETURN jsonb_build_object('mes',p_mes,'loja',p_loja,'situacao',CASE WHEN f=0 THEN 'Aberta' WHEN f=n THEN 'Fechada' ELSE 'Parcialmente fechada' END,'lojas',n,'fechadas',f,'consultadoEm',statement_timestamp());
END $$;
REVOKE ALL ON FUNCTION public.bigmais_exp_competencia_resumo_v2(date,text),public.bigmais_exp_competencia_acao_v2(date,text,text,text,text),public.bigmais_exp_competencia_relatorio_v2(date,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bigmais_exp_competencia_resumo_v2(date,text),public.bigmais_exp_competencia_acao_v2(date,text,text,text,text),public.bigmais_exp_competencia_relatorio_v2(date,text) TO authenticated;
