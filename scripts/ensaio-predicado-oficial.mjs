import {transformarDefinicao} from './preparar-origem-oficial.mjs';
import {writeFileSync} from 'node:fs';
const def="CREATE OR REPLACE FUNCTION bigmais_exp.producao_lote_piloto_v1(r jsonb, loja text)\n RETURNS boolean\n LANGUAGE sql\n IMMUTABLE\n SET search_path TO ''\nAS $function$ SELECT coalesce(r->>'origem'='PILOTO_REAL_DEV_V1' AND jsonb_typeof(r->'lojas_piloto')='array' AND (r->'lojas_piloto') ? loja,false) $function$\n";
const sql=[
 'BEGIN;',
 'CREATE SCHEMA bigmais_exp;',
 transformarDefinicao('producao_lote_piloto_v1',def).trimEnd()+';',
 "DO $test$ DECLARE r jsonb; BEGIN",
 "r:='{\"origem\":\"OPERACAO_OFICIAL_V1\",\"lojas_oficiais\":[\"a\",\"b\"]}'::jsonb;",
 "IF bigmais_exp.producao_lote_piloto_v1(r,'a') IS DISTINCT FROM true THEN RAISE EXCEPTION 'Lote oficial não reconhecido'; END IF;",
 "IF bigmais_exp.producao_lote_piloto_v1(r,'c') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Loja externa aceita'; END IF;",
 "IF bigmais_exp.producao_lote_piloto_v1('{\"origem\":\"PILOTO_REAL_DEV_V1\",\"lojas_oficiais\":[\"a\"]}'::jsonb,'a') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Origem DEV aceita'; END IF;",
 "IF bigmais_exp.producao_lote_piloto_v1('{\"origem\":\"OPERACAO_OFICIAL_V1\",\"lojas_oficiais\":{\"a\":true}}'::jsonb,'a') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Formato inválido aceito'; END IF;",
 "IF bigmais_exp.producao_lote_piloto_v1(NULL,'a') IS DISTINCT FROM false THEN RAISE EXCEPTION 'Lote ausente aceito'; END IF;",
 "IF bigmais_exp.producao_lote_piloto_v1(r,NULL) IS DISTINCT FROM false THEN RAISE EXCEPTION 'Loja ausente aceita'; END IF;",
 "END $test$;",'ROLLBACK;',''
].join('\n');
writeFileSync(process.argv[2],sql,{flag:'wx',mode:0o600});
