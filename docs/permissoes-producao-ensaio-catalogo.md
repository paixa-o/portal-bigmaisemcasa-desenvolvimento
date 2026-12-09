# Ensaio transacional — catálogo de permissões da Produção

Data: 09/12/2026. Exclusivamente DEV. Referência: commit 96ee315. Este ensaio amplia temporariamente o catálogo e valida dependências, sem alterar contas existentes e com ROLLBACK obrigatório. NÃO remover ROLLBACK para publicar: a versão atual do cliente ainda espera 31 ações; a migração definitiva precisa coordenar a compatibilidade de clientes, administrador, perfis vinculados e RPCs por ação/loja. As funções existentes permanecem inalteradas fora da transação. Não liberar dados reais.

Retorno da execução: consulta de ensaio retornada (conferir evidência do conector); catálogo após a execução: [{"catalogo":31,"novas":0}].

```sql
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
-- Ensaio de compatibilidade, não aplicar como migração de liberação.
CREATE OR REPLACE FUNCTION bigmais_exp.acoes_perfil_base_exp(p_perfil text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 SELECT CASE p_perfil
 WHEN 'admin' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','gerenciar_usuarios']::text[] || ARRAY['consultar_lojas','cadastrar_lojas','editar_lojas','consultar_entregadores','cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas']::text[] || ARRAY['concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro','emitir_relatorios']::text[] || ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[] || ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao','emitir_mapas_producao','consultar_relatorios_producao','consultar_pedidos_producao','importar_pedidos_producao','conferir_retiradas_producao']::text[]
 WHEN 'atendimento' THEN ARRAY['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','consultar_entregas','criar_entregas','editar_entregas','excluir_entregas']::text[]
 WHEN 'financeiro' THEN ARRAY['consultar','encaminhar_financeiro','concluir_estorno']::text[]
 ELSE NULL::text[] END;
$function$;
CREATE OR REPLACE FUNCTION bigmais_exp.validar_acoes_admin_exp(p_perfil text, p_loja_id text, p_acoes text[])
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
DECLARE v_todas text[]:=bigmais_exp.acoes_perfil_base_exp('admin'); v_acoes text[];
BEGIN
 IF p_perfil IS NULL OR p_perfil NOT IN ('admin','atendimento','financeiro') OR p_acoes IS NULL OR cardinality(p_acoes) NOT BETWEEN 0 AND 39 OR (cardinality(p_acoes)>0 AND (array_ndims(p_acoes) IS DISTINCT FROM 1 OR array_lower(p_acoes,1) IS DISTINCT FROM 1)) OR array_position(p_acoes,NULL::text) IS NOT NULL OR NOT (p_acoes <@ v_todas)
 OR (SELECT count(DISTINCT x) FROM unnest(p_acoes) x)<>cardinality(p_acoes)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Perfil ou permissoes invalidas'; END IF;
 SELECT coalesce(array_agg(x ORDER BY x),ARRAY[]::text[]) INTO v_acoes FROM unnest(p_acoes) x;
 IF p_perfil='admin' THEN
  IF p_loja_id IS NOT NULL OR NOT (v_todas <@ v_acoes) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Administrador exige todas as permissoes e escopo global'; END IF;
 ELSE
  IF p_loja_id IS NULL OR NOT EXISTS(SELECT 1 FROM bigmais_exp.lojas l WHERE l.id=p_loja_id)
  OR 'gerenciar_usuarios'=ANY(v_acoes)
  OR (v_acoes && ARRAY['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis']::text[] AND NOT ('consultar_usuarios'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro']::text[] AND NOT ('consultar'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['cadastrar_lojas','editar_lojas'] AND NOT ('consultar_lojas'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas'] AND NOT ('consultar_entregadores'=ANY(v_acoes)))
  OR (v_acoes && ARRAY['criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','emitir_relatorios']::text[] AND NOT ('consultar_entregas'=ANY(v_acoes)))
  OR ('gerenciar_designacoes_producao'=ANY(v_acoes) AND NOT (ARRAY['consultar_separacao_producao','consultar_designacoes_producao']::text[] <@ v_acoes))
  OR ('conferir_retiradas_producao'=ANY(v_acoes) AND NOT ('consultar_designacoes_producao'=ANY(v_acoes)))
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Loja ou dependencias das permissoes invalidas'; END IF;
 END IF;
 RETURN v_acoes;
END $function$;
ALTER TABLE bigmais_exp.acessos_auth_exp DROP CONSTRAINT acessos_auth_exp_acoes_check;
ALTER TABLE bigmais_exp.acessos_auth_exp ADD CONSTRAINT acessos_auth_exp_acoes_check
 CHECK (cardinality(acoes) BETWEEN 0 AND 39 AND acoes <@ bigmais_exp.acoes_perfil_base_exp('admin'));
ALTER TABLE bigmais_exp.modelos_perfil_exp DROP CONSTRAINT exp54_modelo_acoes_ck;
ALTER TABLE bigmais_exp.modelos_perfil_exp ADD CONSTRAINT exp54_modelo_acoes_ck CHECK (cardinality(acoes) BETWEEN 0 AND 39);
INSERT INTO bigmais_exp.catalogo_permissoes_exp(codigo,modulo,descricao,escopo,estado) VALUES
 ('consultar_separacao_producao','Producao','Consultar separação','loja','existente'),
 ('consultar_designacoes_producao','Producao','Consultar designações','loja','existente'),
 ('gerenciar_designacoes_producao','Producao','Gerenciar designações','loja','existente'),
 ('emitir_mapas_producao','Producao','Emitir mapas de produção','loja','existente'),
 ('consultar_relatorios_producao','Producao','Consultar relatórios','loja','existente'),
 ('consultar_pedidos_producao','Producao','Consultar pedidos','loja','existente'),
 ('importar_pedidos_producao','Producao','Importar pedidos','loja','existente'),
 ('conferir_retiradas_producao','Producao','Conferir retiradas','loja','existente');
-- Testes apenas de catálogo e validação; não modificar contas existentes.
DO $teste$
DECLARE
  acoes text[] := ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao','emitir_mapas_producao','consultar_relatorios_producao','consultar_pedidos_producao','importar_pedidos_producao','conferir_retiradas_producao']::text[];
  a text[]; todas text[]; loja text; mascara integer; i integer;
  esperado boolean; aceitou boolean; aprovados integer := 0;
BEGIN
  SELECT id INTO loja FROM bigmais_exp.lojas ORDER BY id LIMIT 1;
  IF loja IS NULL THEN RAISE EXCEPTION 'Sem loja para ensaio'; END IF;
  todas := bigmais_exp.acoes_perfil_base_exp('admin');
  IF cardinality(todas) <> 39 OR (SELECT count(*) FROM bigmais_exp.catalogo_permissoes_exp) <> 39
    OR (SELECT count(DISTINCT x) FROM unnest(todas) x) <> 39 THEN RAISE EXCEPTION 'Catálogo divergente'; END IF;
  IF cardinality(bigmais_exp.acoes_perfil_base_exp('atendimento')) <> 8
    OR cardinality(bigmais_exp.acoes_perfil_base_exp('financeiro')) <> 3
    OR bigmais_exp.acoes_perfil_base_exp('atendimento') && acoes
    OR bigmais_exp.acoes_perfil_base_exp('financeiro') && acoes THEN RAISE EXCEPTION 'Perfil padrão alterado'; END IF;
  IF cardinality(bigmais_exp.validar_acoes_admin_exp('admin',NULL,todas)) <> 39 THEN RAISE EXCEPTION 'Administrador incompatível'; END IF;
  FOR mascara IN 0..255 LOOP
    a := ARRAY[]::text[];
    FOR i IN 1..8 LOOP
      IF (mascara & (1 << (i-1))) <> 0 THEN a := array_append(a,acoes[i]); END IF;
    END LOOP;
    esperado := (NOT (acoes[3]=ANY(a)) OR (acoes[1]=ANY(a) AND acoes[2]=ANY(a)))
             AND (NOT (acoes[8]=ANY(a)) OR acoes[2]=ANY(a));
    aceitou := true;
    BEGIN
      PERFORM bigmais_exp.validar_acoes_admin_exp('atendimento',loja,a);
    EXCEPTION WHEN SQLSTATE '22023' THEN aceitou := false;
    END;
    IF aceitou IS DISTINCT FROM esperado THEN RAISE EXCEPTION 'Matriz divergente: %',mascara; END IF;
    aprovados := aprovados + 1;
  END LOOP;
  IF aprovados <> 256 THEN RAISE EXCEPTION 'Matriz incompleta'; END IF;
END $teste$;
SELECT 256 AS combinacoes_verificadas, count(*) AS catalogo_ensaio FROM bigmais_exp.catalogo_permissoes_exp;
ROLLBACK;
```
