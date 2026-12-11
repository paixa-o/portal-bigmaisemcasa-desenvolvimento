import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const str=v=>"'"+String(v).replaceAll("'","''")+"'";
const arr=v=>"ARRAY["+v.map(str).join(',')+"]::text[]";
const fields=['codigo','modulo','descricao','escopo','estado'];
const row=(r,extra)=>'('+fields.map(k=>str(r[k])).join(',')+(extra?','+arr(r.dependencias)+','+(r.sensivel?'true':'false'):'')+')';
export function preparar(m){
 assert.equal(m.status,'ENSAIO');assert.equal(m.existentes.length,31);assert.equal(m.novas.length,26);
 const todas=[...m.existentes,...m.novas],codes=new Set(todas.map(r=>r.codigo));
 assert.equal(codes.size,57);
 for(const r of todas)assert.ok(fields.every(k=>typeof r[k]==='string'&&r[k].length)&&/^[a-z_]+$/.test(r.codigo));
 for(const r of m.novas)assert.ok(Array.isArray(r.dependencias)&&r.dependencias.every(c=>codes.has(c)&&c!==r.codigo)&&typeof r.sensivel==='boolean');
 const expected=m.existentes.map(r=>row(r,false)).join(',\n');
 const added=m.novas.map(r=>row(r,true)).join(',\n');
 return [
 "-- Ensaio: catálogo sem concessão de ações a contas ou perfis.",
 "DO $catalogo$ BEGIN IF current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Ensaio isolado não confirmado'; END IF;",
 "IF (SELECT count(*) FROM bigmais_exp.catalogo_permissoes_exp)<>31 OR EXISTS((SELECT codigo,modulo,descricao,escopo,estado FROM bigmais_exp.catalogo_permissoes_exp) EXCEPT (VALUES "+expected+")) THEN RAISE EXCEPTION 'Catálogo original divergente'; END IF;",
 "END $catalogo$;",
 "INSERT INTO bigmais_exp.catalogo_permissoes_exp(codigo,modulo,descricao,escopo,estado,dependencias,sensivel) VALUES "+added+";",
 "-- Cargos derivados exclusivamente dos registros do ambiente em que o ensaio roda.",
 "DO $cargos$ BEGIN IF EXISTS(SELECT 1 FROM bigmais_exp.cargos_funcionais) OR EXISTS(SELECT 1 FROM bigmais_exp.cargos_funcionais_alias) OR EXISTS(SELECT 1 FROM bigmais_exp.cargos_funcionais_historico) THEN RAISE EXCEPTION 'Catálogo de cargos já iniciado'; END IF; IF EXISTS(SELECT 1 FROM (SELECT cargo_profissional AS nome FROM bigmais_exp.entregadores UNION ALL SELECT cargo FROM bigmais_exp.usuarios) x WHERE char_length(btrim(nome))>120) THEN RAISE EXCEPTION 'Cargo acima do limite'; END IF; END $cargos$;",
 "INSERT INTO bigmais_exp.cargos_funcionais(nome) SELECT DISTINCT ON (lower(btrim(nome))) btrim(nome) FROM (SELECT cargo_profissional AS nome FROM bigmais_exp.entregadores UNION ALL SELECT cargo FROM bigmais_exp.usuarios UNION ALL SELECT 'Motorista e ajudante') origem WHERE nome IS NOT NULL AND btrim(nome)<>'' ORDER BY lower(btrim(nome)),btrim(nome);",
 "INSERT INTO bigmais_exp.cargos_funcionais_alias(nome_chave,cargo_id) SELECT lower(nome),id FROM bigmais_exp.cargos_funcionais;",
 "INSERT INTO bigmais_exp.cargos_funcionais_historico(cargo_id,acao,nome,descricao,ativo) SELECT id,'base',nome,descricao,ativo FROM bigmais_exp.cargos_funcionais;",
 "UPDATE bigmais_exp.entregadores e SET cargo_id=c.id FROM bigmais_exp.cargos_funcionais c WHERE e.cargo_id IS NULL AND lower(btrim(e.cargo_profissional))=lower(c.nome);",
 "DO $check$ BEGIN IF (SELECT count(*) FROM bigmais_exp.catalogo_permissoes_exp)<>57 OR EXISTS(SELECT 1 FROM bigmais_exp.entregadores WHERE nullif(btrim(cargo_profissional),'') IS NOT NULL AND cargo_id IS NULL) OR (SELECT count(*) FROM bigmais_exp.cargos_funcionais_alias)<>(SELECT count(*) FROM bigmais_exp.cargos_funcionais) OR (SELECT count(*) FROM bigmais_exp.cargos_funcionais_historico WHERE acao='base')<>(SELECT count(*) FROM bigmais_exp.cargos_funcionais) THEN RAISE EXCEPTION 'Inicialização incompleta'; END IF; END $check$;",''
 ].join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const m=JSON.parse(readFileSync('docs/liberacao/catalogo-inicial-oficial-2026-12-11.json','utf8'));
 writeFileSync(process.argv[2],"BEGIN;\n"+preparar(m)+"ROLLBACK;\n",{flag:'wx',mode:0o600});
}
