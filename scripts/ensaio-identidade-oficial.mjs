import {readFileSync,writeFileSync} from 'node:fs';
import {adaptar} from './preparar-identidade-oficial.mjs';
const f=JSON.parse(readFileSync('scripts/fixtures-identidade-oficial.json','utf8'));
const setup=[
'BEGIN;',
'CREATE SCHEMA auth; CREATE SCHEMA bigmais_exp;',
"CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('ensaio.uid',true),'')::uuid $$;",
'CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz);',
'CREATE TABLE bigmais_exp.logins_exp(login text PRIMARY KEY,auth_id uuid);',
'CREATE TABLE bigmais_exp.ativacoes_funcionario50(auth_id uuid,usado_em timestamptz);',
'CREATE TABLE bigmais_exp.acessos_auth_exp(auth_id uuid PRIMARY KEY,usuario_id text,perfil text,ativo boolean,tipo_acesso text);',
'CREATE TABLE bigmais_exp.entregadores(id text PRIMARY KEY,status text);',
'CREATE TABLE bigmais_exp.acessos_entregador_exp(auth_id uuid,entregador_id text,ativo boolean);',
...f.map(x=>adaptar(x.nome,x.def).trimEnd()+';'),
"INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,CASE WHEN i=1 THEN 'admin@teste.invalid' ELSE 'pessoa'||i||'@example.com' END,CASE WHEN i=8 THEN NULL ELSE now() END FROM generate_series(1,9)i;",
"INSERT INTO bigmais_exp.logins_exp SELECT CASE WHEN i=1 THEN 'admin' ELSE 'pessoa'||i END,('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid FROM generate_series(1,9)i;",
"INSERT INTO bigmais_exp.entregadores SELECT 'p'||i,CASE WHEN i=5 THEN 'Inativo' ELSE 'Ativo' END FROM generate_series(2,9)i;",
"INSERT INTO bigmais_exp.acessos_entregador_exp SELECT ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'p'||i,i<>9 FROM generate_series(2,9)i;",
"INSERT INTO bigmais_exp.acessos_auth_exp SELECT ('00000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,CASE WHEN i=1 THEN 'admin' ELSE 'pessoa'||i END,CASE WHEN i=1 THEN 'admin' ELSE 'atendimento' END,i NOT IN (3,4),CASE WHEN i=1 THEN 'admin' WHEN i=3 THEN 'individual' ELSE 'operacional' END FROM generate_series(1,5)i;",
"INSERT INTO bigmais_exp.ativacoes_funcionario50 VALUES ('00000000-0000-4000-8000-000000000007',NULL);",
"DO $test$ DECLARE i integer; esperado text[]:=ARRAY['interno','interno','entregador',NULL,NULL,'entregador',NULL,NULL,NULL]; r jsonb; BEGIN FOR i IN 1..9 LOOP r:=public.bigmais_exp_resolver_login_servidor(CASE WHEN i=1 THEN 'admin' ELSE 'pessoa'||i END); IF (r->>'tipo') IS DISTINCT FROM esperado[i] THEN RAISE EXCEPTION 'Cenário de login % divergente',i; END IF; END LOOP;",
"PERFORM set_config('ensaio.uid','00000000-0000-4000-8000-000000000003',true); IF bigmais_exp.identidade_entrega48() IS DISTINCT FROM 'p3' THEN RAISE EXCEPTION 'Individual negado'; END IF;",
"PERFORM set_config('ensaio.uid','00000000-0000-4000-8000-000000000004',true); IF bigmais_exp.identidade_entrega48() IS NOT NULL THEN RAISE EXCEPTION 'Operacional inativo aceito'; END IF;",
"PERFORM set_config('ensaio.uid','00000000-0000-4000-8000-000000000005',true); IF bigmais_exp.identidade_entrega48() IS NOT NULL THEN RAISE EXCEPTION 'Funcionário inativo aceito'; END IF;",
"PERFORM set_config('ensaio.uid','00000000-0000-4000-8000-000000000009',true); IF bigmais_exp.identidade_entrega48() IS NOT NULL THEN RAISE EXCEPTION 'Vínculo inativo aceito'; END IF;",
"END $test$;",
'ROLLBACK;',''
].join('\n');
writeFileSync(process.argv[2],setup,{flag:'wx',mode:0o600});
