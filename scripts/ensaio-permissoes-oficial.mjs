import {readFileSync,writeFileSync} from 'node:fs';
import {adaptar} from './preparar-permissoes-oficial.mjs';
const f=JSON.parse(readFileSync('scripts/fixtures-permissoes-oficial.json','utf8'));
const m=JSON.parse(readFileSync('docs/liberacao/catalogo-inicial-oficial-2026-12-11.json','utf8'));
const q=v=>"'"+v.replaceAll("'","''")+"'";
const rows=[...m.existentes.map(x=>({...x,dependencias:[]})),...m.novas].map(x=>'('+q(x.codigo)+',ARRAY['+x.dependencias.map(q).join(',')+']::text[])').join(',\n');
const sql=['BEGIN;','CREATE SCHEMA bigmais_exp;','CREATE TABLE bigmais_exp.lojas(id text PRIMARY KEY);','INSERT INTO bigmais_exp.lojas VALUES (\'A\');','CREATE TABLE bigmais_exp.catalogo_permissoes_exp(codigo text PRIMARY KEY,dependencias text[] NOT NULL);','INSERT INTO bigmais_exp.catalogo_permissoes_exp VALUES '+rows+';',...f.map(x=>adaptar(x.nome,x.def).trimEnd()+';'),
"DO $test$ DECLARE todas text[]:=bigmais_exp.acoes_perfil_base_exp('admin'); caso record; r text[]; BEGIN",
"IF cardinality(todas)<>57 OR (SELECT count(DISTINCT x) FROM unnest(todas) x)<>57 THEN RAISE EXCEPTION 'Catálogo'; END IF;",
"FOR caso IN SELECT * FROM (VALUES ('admin',NULL::text,todas,true),('admin',NULL::text,todas[1:31],false),('admin','A',todas,false),('atendimento','A',ARRAY['consultar_colaboradores','registrar_atestados','consultar_atestados'],true),('atendimento','A',ARRAY['registrar_atestados'],false),('atendimento','A',ARRAY['consultar_colaboradores','gerenciar_eventos','consultar_agenda'],true),('atendimento','A',ARRAY['gerenciar_eventos','consultar_agenda'],false),('atendimento','A',ARRAY['gerenciar_designacoes_producao','consultar_separacao_producao','consultar_designacoes_producao'],true),('atendimento','A',ARRAY['gerenciar_designacoes_producao'],false),('atendimento','A',ARRAY['conferir_retiradas_producao'],false),('atendimento','B',ARRAY['consultar'],false),('atendimento','A',ARRAY['gerenciar_usuarios'],false),('atendimento','A',ARRAY['consultar','consultar'],false),('atendimento','A',ARRAY['inexistente'],false),('atendimento','A',ARRAY[]::text[],true)) AS t(perfil,loja,acoes,ok) LOOP",
"BEGIN r:=bigmais_exp.validar_acoes_admin_exp(caso.perfil,caso.loja,caso.acoes); IF NOT caso.ok THEN RAISE EXCEPTION 'Caso proibido aceito'; END IF; EXCEPTION WHEN invalid_parameter_value THEN IF caso.ok THEN RAISE; END IF; END;",
"END LOOP; END $test$;",'ROLLBACK;',''].join('\n');
writeFileSync(process.argv[2],sql,{flag:'wx',mode:0o600});
