// Transformações restritas ao catálogo conferido. Não conecta a banco nem publica.
import { alvos as origem, transformarDefinicao } from './preparar-origem-oficial.mjs';
import { createHash } from 'node:crypto';
import { readFileSync,writeFileSync } from 'node:fs';
import { resolve,isAbsolute,sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

export const adicionais=Object.freeze([
  {
    "nome": "producao_designar_rascunho_v1",
    "esquema": "bigmais_exp",
    "sig": "bigmais_exp.producao_designar_rascunho_v1(uuid, uuid, uuid, text, text, text, bigint[], uuid)",
    "hash": "fc585ca8b5d8f708392ff1a9bcca49de",
    "service": false,
    "antes": 37,
    "depois": 36
  },
  {
    "nome": "producao_designar_rascunho_v2",
    "esquema": "bigmais_exp",
    "sig": "bigmais_exp.producao_designar_rascunho_v2(uuid, uuid, uuid, text, text, text, bigint[], uuid)",
    "hash": "0dc5ba135a8c4ef86fff6705b1f9f105",
    "service": false,
    "antes": 39,
    "depois": 38
  },
  {
    "nome": "producao_itens_internos_v2",
    "esquema": "bigmais_exp",
    "sig": "bigmais_exp.producao_itens_internos_v2(bigmais_exp.acessos_auth_exp)",
    "hash": "47e9f209af450394107e3144d2d7cbca",
    "service": false,
    "antes": 38,
    "depois": 37
  },
  {
    "nome": "bigmais_exp_producao_coletor_v1",
    "esquema": "public",
    "sig": "public.bigmais_exp_producao_coletor_v1(uuid, uuid, text, jsonb)",
    "hash": "d8f537a293bd0d1f2034f2b62d6fb2c0",
    "service": true,
    "antes": 192,
    "depois": 187
  },
  {
    "nome": "bigmais_exp_producao_consulta_v2",
    "esquema": "public",
    "sig": "public.bigmais_exp_producao_consulta_v2(uuid, uuid, text)",
    "hash": "44d613e4b652b598e85aed0c113a2ee2",
    "service": true,
    "antes": 72,
    "depois": 71
  },
  {
    "nome": "bigmais_exp_producao_departamentos_v1",
    "esquema": "public",
    "sig": "public.bigmais_exp_producao_departamentos_v1(uuid, uuid, text, jsonb)",
    "hash": "3ee9866d4173fa25b36e9b65d9461e71",
    "service": true,
    "antes": 126,
    "depois": 125
  },
  {
    "nome": "bigmais_exp_producao_painel_v1",
    "esquema": "public",
    "sig": "public.bigmais_exp_producao_painel_v1(uuid, uuid, jsonb, text)",
    "hash": "a72d0a52613c4c97257205c127ace8fe",
    "service": true,
    "antes": 52,
    "depois": 51
  },
  {
    "nome": "bigmais_exp_producao_painel_v2",
    "esquema": "public",
    "sig": "public.bigmais_exp_producao_painel_v2(uuid, uuid, jsonb, text)",
    "hash": "20c10475a4b7a552e3e478512e824b84",
    "service": true,
    "antes": 53,
    "depois": 52
  },
  {
    "nome": "producao_exigir_designacao_v2",
    "esquema": "bigmais_exp",
    "sig": "bigmais_exp.producao_exigir_designacao_v2(bigmais_exp.acessos_auth_exp, bigint, bigint)",
    "hash": "f55c370a4e4a44ba9f88bb1d65585bb6",
    "service": false,
    "antes": 28,
    "depois": 19
  },
  {
    "nome": "bigmais_exp_producao_lotes_homologacao_v1",
    "esquema": "public",
    "sig": "public.bigmais_exp_producao_lotes_homologacao_v1(uuid, uuid)",
    "hash": "173ac503ed906d7d968689850698181f",
    "service": true,
    "antes": 12,
    "depois": 11
  }
]);
export const alvos=Object.freeze([...origem,...adicionais]);

export function limitarConsulta(source){
 const lines=source.split('\n');const idx=lines.findIndex(l=>l.trimStart().startsWith("'colaboradores',(SELECT"));const j=lines.findIndex(l=>l.trimStart().startsWith("'habilitacoes',(SELECT"));
 if(idx<0||j<0||!lines[idx].includes("WHERE a.ativo AND a.nome IS NOT NULL")||!lines[j].includes("WHERE a.elegivel OR a.habilitado"))throw Error('Agregações originais não localizadas');
 const filtro="p_area='departamentos' AND (v_raiz OR ARRAY['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao']::text[] <@ v_acesso.acoes)";
 const proj="(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.auth_id::text,'nome',a.nome,'lojas',(SELECT coalesce(jsonb_agg(l.id ORDER BY l.id),'[]') FROM bigmais_exp.lojas l WHERE l.id=ANY(a.lojas_adicionais) AND l.id=ANY(v_lojas))) ORDER BY a.nome,a.auth_id),'[]') FROM bigmais_exp.producao_identidades_separacao_v1 a WHERE a.ativo AND a.nome IS NOT NULL AND a.lojas_adicionais && v_lojas)";
 lines[idx]="    'colaboradores',CASE WHEN "+filtro+" THEN "+proj+" ELSE '[]'::jsonb END,";
 lines[j]="    'habilitacoes','[]'::jsonb,";
 if(!lines.some(l=>l.includes("FROM jsonb_array_elements(v_result->'colaboradores')")&&l.includes("x=ANY(v_lojas)"))||!lines.some(l=>l.includes("WHERE j->>'loja_id'=ANY(v_lojas)")))throw Error('Projeção de segurança final ausente');
 return lines.join('\n');
}

export function fecharLegado(source){
 const marker=" IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;";
 if(source.split(marker).length!==2||!source.includes("a.ativo AND a.perfil='admin' AND 'gerenciar_usuarios'=ANY(a.acoes)")||!source.includes("RETURN public.bigmais_exp_producao_mutacao_v2"))throw Error('Guarda legada não localizada');
 return source.replace(marker,marker+"\n IF NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação oficial não habilitada';END IF;");
}

export function transformar(nome,source){
 const exact=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Marcador não único: '+nome+' / '+a.slice(0,65));return s.replace(a,b)};
 const cut=(s,a,b,novo='')=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<0||s.indexOf(a,i+1)>=0)throw Error('Bloco não localizado: '+nome);return s.slice(0,i)+novo+s.slice(j)};
 if(!source.startsWith('CREATE OR REPLACE FUNCTION ')||!source.includes("SET search_path TO ''"))throw Error('Formato inválido');
 let s=source;
 if(nome==='producao_exigir_designacao_v2'){
 s=cut(s,"\n ELSE\n -- Toda designação alterável","\n END IF;\n PERFORM","\n ELSE\n  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação oficial não habilitada';");
 }else if(nome==='bigmais_exp_producao_lotes_homologacao_v1'){
 s=cut(s,"\n RETURN (SELECT coalesce(jsonb_agg","\nEND $function$","\n RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação oficial não habilitada';");
 }else{
 const start='((NOT bigmais_exp.producao_piloto_real_ativo() AND ((((p.pedido_id=';
 const end='OR (bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id)))';
 const i=s.indexOf(start),j=s.indexOf(end,i);
 if(i<0||j<0||s.indexOf(start,i+1)>=0||s.indexOf(end,j+1)>=0)throw Error('Predicado de lote não reconhecido: '+nome);
 s=s.slice(0,i)+'(bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_lote_piloto_v1(imp.resumo,p.loja_id))'+s.slice(j+end.length);
 if(nome==='bigmais_exp_producao_consulta_v2'||nome==='bigmais_exp_producao_departamentos_v1')s=exact(s,'NOT bigmais_exp.producao_piloto_real_ativo() OR bigmais_exp.producao_designacao_piloto_v1(d.id)','bigmais_exp.producao_piloto_real_ativo() AND bigmais_exp.producao_designacao_piloto_v1(d.id)');
 if(nome==='bigmais_exp_producao_coletor_v1'){
 const old="(bigmais_exp.producao_piloto_real_ativo() OR v_item->>'loja_id'='loja-9-5181')";
 if(s.split(old).length!==3)throw Error('Guardas da balança divergentes');
 s=s.replaceAll(old,'bigmais_exp.producao_piloto_real_ativo()');
 s=exact(s,'-- Somente catálogo fictício da loja. Prioridade ao código completo (SKU/EAN).','-- Catálogo oficial. Prioridade ao código completo (SKU/EAN).');
 s=cut(s,'      IF NOT bigmais_exp.producao_piloto_real_ativo() THEN v_sku_balanca:=CASE','     END IF;');
 s=cut(s,'     SELECT DISTINCT i.sku,i.ean,i.descricao,i.unidade FROM bigmais_exp.pedidos_itens','     SELECT pr.sku,pr.ean,pr.descricao');
 s=exact(s,' OR (NOT bigmais_exp.producao_piloto_real_ativo() AND c.sku=v_sku_balanca AND c.ean=v_bloco)','');
 }
 }
 if(nome==='bigmais_exp_producao_consulta_v2')s=limitarConsulta(s);
 if(nome==='bigmais_exp_producao_departamentos_v1')s=fecharLegado(s);
 if(/MASSA_FICTICIA_DEV_V1|PILOTO_REAL_DEV_V1|[0-9a-f]{64}|999999990001|999999999001|v_sku_balanca:=CASE/.test(s))throw Error('Ramo fictício residual: '+nome);
 return s;
}

export function gerarEnsaio(rows){
 assert.ok(Array.isArray(rows)&&rows.length===alvos.length,'Catálogo deve conter os 13 alvos');
 const blocos=alvos.map(t=>{
  const m=rows.filter(r=>r.nome===t.nome&&r.esquema===t.esquema);
  assert.equal(m.length,1,'Assinatura ausente ou ambígua');
  const r=m[0];
  assert.equal(r.hash,t.hash,'Hash de catálogo divergente');
  assert.equal(createHash('md5').update(r.def,'utf8').digest('hex'),t.hash,'Definição alterada');
  return {t,sql:origem.includes(t)?transformarDefinicao(t.nome,r.def):transformar(t.nome,r.def)};
 });
 const guards=alvos.map(t=>"  IF md5(pg_get_functiondef(to_regprocedure('"+t.sig+"'))) IS DISTINCT FROM '"+t.hash+"' THEN RAISE EXCEPTION 'Base divergente: "+t.nome+"'; END IF;");
 return [
  '-- ENSAIO PARCIAL. NÃO EXECUTAR NO DEV OU OFICIAL. NÃO PUBLICAR.',
  'BEGIN;', "SET LOCAL lock_timeout = '3s';", "SET LOCAL statement_timeout = '60s';",
  "DO $guard$ BEGIN IF current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Ensaio isolado não confirmado'; END IF;",
  ...guards,'END $guard$;',
  ...blocos.flatMap(({t,sql})=>[sql.trimEnd()+';','REVOKE ALL ON FUNCTION '+t.sig+' FROM PUBLIC, anon, authenticated, service_role;',...(t.service?['GRANT EXECUTE ON FUNCTION '+t.sig+' TO service_role;']:[])]),
  'ROLLBACK;', ''
 ].join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,output]=process.argv.slice(2);
 assert.ok(input&&output&&isAbsolute(input)&&isAbsolute(output),'Use caminhos absolutos privados');
 const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok(![input,output].some(p=>resolve(p)===root||resolve(p).startsWith(root+sep)),'Não guardar definições no repositório');
 assert.notEqual(resolve(input),resolve(output));
 writeFileSync(output,gerarEnsaio(JSON.parse(readFileSync(input,'utf8'))),{flag:'wx',mode:0o600});
 console.log('Ensaio parcial gerado. Nenhuma conexão executada.');
}
