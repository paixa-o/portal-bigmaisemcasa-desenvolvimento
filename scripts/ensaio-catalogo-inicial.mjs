import {readFileSync,writeFileSync} from 'node:fs';
import {preparar} from './preparar-catalogo-inicial.mjs';
const m=JSON.parse(readFileSync('docs/liberacao/catalogo-inicial-oficial-2026-12-11.json','utf8'));
const quote=s=>"'"+s.replaceAll("'","''")+"'";
const existing=m.existentes.map(r=>'('+['codigo','modulo','descricao','escopo','estado'].map(k=>quote(r[k])).join(',')+')').join(',\n');
const sql=readFileSync(process.argv[2],'utf8');
if(!sql.trimEnd().endsWith('ROLLBACK;'))throw Error('Ensaio não reversível');
const seed=[
"INSERT INTO bigmais_exp.catalogo_permissoes_exp(codigo,modulo,descricao,escopo,estado) VALUES "+existing+";",
preparar(m),
"DO $seed$ BEGIN IF (SELECT count(*) FROM bigmais_exp.cargos_funcionais)<>1 OR NOT EXISTS(SELECT 1 FROM bigmais_exp.cargos_funcionais WHERE nome='Motorista e ajudante') THEN RAISE EXCEPTION 'Cargo base incorreto'; END IF; IF EXISTS(SELECT 1 FROM bigmais_exp.acessos_auth_exp) OR EXISTS(SELECT 1 FROM bigmais_exp.modelos_perfil_exp) THEN RAISE EXCEPTION 'Atribuição indevida'; END IF; END $seed$;",
"ROLLBACK;"
].join('\n');
writeFileSync(process.argv[3],sql.trimEnd().slice(0,-'ROLLBACK;'.length)+seed+'\n',{flag:'wx',mode:0o600});
