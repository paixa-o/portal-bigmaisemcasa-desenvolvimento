import {readFileSync,writeFileSync} from 'node:fs';
import {adaptar} from './preparar-perfis-oficial.mjs';
const f=JSON.parse(readFileSync('scripts/fixtures-perfis-oficial.json','utf8'));
const sql=['BEGIN;','CREATE SCHEMA bigmais_exp;','CREATE TABLE bigmais_exp.lojas(id text PRIMARY KEY);','INSERT INTO bigmais_exp.lojas VALUES (\'A\'),(\'B\'),(\'C\');','CREATE TABLE bigmais_exp.entregadores(id text PRIMARY KEY,status text);','CREATE TABLE bigmais_exp.acessos_entregador_exp(auth_id uuid,entregador_id text);','CREATE TABLE bigmais_exp.acessos_auth_exp(auth_id uuid PRIMARY KEY,perfil text,loja_id text,lojas_adicionais text[],acoes text[],ativo boolean);',adaptar('validar_escopo_exp',f[0].def).trimEnd()+';',
'CREATE TRIGGER escopo BEFORE INSERT OR UPDATE ON bigmais_exp.acessos_auth_exp FOR EACH ROW EXECUTE FUNCTION bigmais_exp.validar_escopo_exp();',
"INSERT INTO bigmais_exp.entregadores VALUES ('p','Ativo'); INSERT INTO bigmais_exp.acessos_entregador_exp VALUES ('00000000-0000-4000-8000-000000000001','p');",
"INSERT INTO bigmais_exp.acessos_auth_exp VALUES ('00000000-0000-4000-8000-000000000001','atendimento','A',ARRAY['B'],ARRAY['consultar'],true);",
"DO $test$ BEGIN",
"UPDATE bigmais_exp.acessos_auth_exp SET acoes=ARRAY['consultar','consultar_entregas']; IF (SELECT lojas_adicionais FROM bigmais_exp.acessos_auth_exp) IS DISTINCT FROM ARRAY['B'] THEN RAISE EXCEPTION 'Edição de ações mudou escopo'; END IF;",
"UPDATE bigmais_exp.acessos_auth_exp SET perfil='financeiro'; IF (SELECT lojas_adicionais FROM bigmais_exp.acessos_auth_exp) IS DISTINCT FROM ARRAY['B'] THEN RAISE EXCEPTION 'Perfil mudou escopo'; END IF;",
"UPDATE bigmais_exp.acessos_auth_exp SET ativo=false; IF (SELECT lojas_adicionais FROM bigmais_exp.acessos_auth_exp) IS DISTINCT FROM ARRAY['B'] THEN RAISE EXCEPTION 'Suspensão mudou escopo'; END IF;",
"UPDATE bigmais_exp.entregadores SET status='Inativo'; BEGIN UPDATE bigmais_exp.acessos_auth_exp SET ativo=true; RAISE EXCEPTION 'Inativo ativado'; EXCEPTION WHEN check_violation THEN NULL; END;",
"UPDATE bigmais_exp.entregadores SET status='Ativo'; UPDATE bigmais_exp.acessos_auth_exp SET ativo=true;",
"UPDATE bigmais_exp.acessos_auth_exp SET loja_id='C'; IF (SELECT lojas_adicionais FROM bigmais_exp.acessos_auth_exp) IS DISTINCT FROM ARRAY[]::text[] THEN RAISE EXCEPTION 'Troca da principal reteve escopo antigo'; END IF;",
"UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=ARRAY['A','B']; IF (SELECT lojas_adicionais FROM bigmais_exp.acessos_auth_exp) IS DISTINCT FROM ARRAY['A','B'] THEN RAISE EXCEPTION 'Escopo explícito não aplicado'; END IF;",
"BEGIN UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=ARRAY['X']; RAISE EXCEPTION 'Loja inexistente aceita'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;",
"BEGIN UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=ARRAY['A','A']; RAISE EXCEPTION 'Duplicidade aceita'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;",
"BEGIN UPDATE bigmais_exp.acessos_auth_exp SET lojas_adicionais=ARRAY['C']; RAISE EXCEPTION 'Loja principal duplicada'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;",
"BEGIN UPDATE bigmais_exp.acessos_auth_exp SET perfil='admin'; RAISE EXCEPTION 'Admin com adicionais aceito'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;",
"END $test$;",'ROLLBACK;',''].join('\n');
writeFileSync(process.argv[2],sql,{flag:'wx',mode:0o600});
