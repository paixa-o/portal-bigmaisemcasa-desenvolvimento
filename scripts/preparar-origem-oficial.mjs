// Gerador local de ensaio; não conecta a banco, não executa SQL, não publica.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

export const alvos = Object.freeze([
  {
    "nome": "producao_lote_piloto_v1",
    "esquema": "bigmais_exp",
    "hash": "e909957cc6737a916d048787da51ae4f",
    "sig": "bigmais_exp.producao_lote_piloto_v1(jsonb,text)",
    "service": false
  },
  {
    "nome": "bigmais_exp_producao_homologar_v2",
    "esquema": "public",
    "hash": "880112c74a789df57e62aa1d3d02fb4f",
    "sig": "public.bigmais_exp_producao_homologar_v2(uuid,uuid,text,text,text,bigint,jsonb)",
    "service": true
  },
  {
    "nome": "bigmais_exp_producao_historico_v2",
    "esquema": "public",
    "hash": "da0606e946df5844bb442a1144ec5ec2",
    "sig": "public.bigmais_exp_producao_historico_v2(uuid,uuid)",
    "service": true
  }
]);

export function transformarDefinicao(nome,source){
 const exact=(s,a,b)=>{if(!s.includes(a))throw Error('Marcador obrigatório ausente: '+nome);return s.replaceAll(a,b);};
 if(!source.startsWith('CREATE OR REPLACE FUNCTION ')||!source.includes('$function$')||!source.includes("SET search_path TO ''"))throw Error('Formato de catálogo não reconhecido: '+nome);
 if(nome==='producao_lote_piloto_v1'){
   let s=exact(source,"PILOTO_REAL_DEV_V1","OPERACAO_OFICIAL_V1");
   s=exact(s,'lojas_piloto','lojas_oficiais');
   if(!s.includes("jsonb_typeof(r->'lojas_oficiais')='array'")||!s.includes("(r->'lojas_oficiais') ? loja"))throw Error('Verificação de loja ausente');
   return s;
 }
 const marca=nome==='bigmais_exp_producao_homologar_v2'?"\n END IF;\n IF p_hash_completo IS NULL":"\n END IF;\n -- Os dois pares de homologação";
 if(!source.includes(marca)||!source.endsWith('END $function$\n'))throw Error('Ramo experimental não localizado: '+nome);
 let s=source.slice(0,source.indexOf(marca))+"\n END IF;\n RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação oficial não habilitada';\nEND $function$\n";
 s=exact(s,'PILOTO_REAL_DEV_V1','OPERACAO_OFICIAL_V1');
 s=exact(s,'lojas_piloto','lojas_oficiais');
 if(nome==='bigmais_exp_producao_homologar_v2'){
   s=exact(s,'Lote de outro ambiente de homologação','Lote de outra origem operacional');
   for(const marker of ['producao_autorizar_escrita_v2','pg_advisory_xact_lock','producao_exigir_lote_v2','Identificador reservado à massa fictícia','producao_lote_piloto_v1','bigmais_exp_producao_importar_servidor_v2',"IF NOT coalesce((r->>'reenvio')::boolean,false)",'SELECT * INTO STRICT v_reg',"status='CONCLUIDA'"])if(!s.includes(marker))throw Error('Controle ausente: '+marker);
 }else{
   for(const marker of ['bigmais_exp_producao_contexto_v2',"i.status='CONCLUIDA'","jsonb_typeof(i.resumo->'lojas_oficiais')='array'","NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(i.resumo->'lojas_oficiais')",'NOT EXISTS(SELECT 1 FROM jsonb_array_elements(c'])if(!s.includes(marker))throw Error('Controle ausente: '+marker);
 }
 if(/PILOTO_REAL_DEV_V1|lojas_piloto|[0-9a-f]{64}/.test(s))throw Error('Origem ou hash experimental residual');
 return s;
}

export function gerar(rows){
 assert.ok(Array.isArray(rows)&&rows.length===alvos.length,'Exportação deve conter exatamente os três alvos');
 const blocos=alvos.map(t=>{
   const matches=rows.filter(x=>x.nome===t.nome&&x.esquema===t.esquema);
   assert.equal(matches.length,1,'Assinatura ausente ou ambígua');
   const r=matches[0];
   assert.equal(r.hash,t.hash,'Hash de catálogo divergente; revisar fonte');
   assert.equal(createHash('md5').update(r.def,'utf8').digest('hex'),t.hash,'Definição alterada');
   return {t,sql:transformarDefinicao(t.nome,r.def)};
 });
 const guard=alvos.map(t=>"  IF md5(pg_get_functiondef(to_regprocedure('"+t.sig+"'))) IS DISTINCT FROM '"+t.hash+"' THEN RAISE EXCEPTION 'Base divergente: "+t.nome+"'; END IF;").join('\n');
 return [
  '-- RASCUNHO PARCIAL. SOMENTE CLONE DESCARTÁVEL. NÃO PUBLICAR.',
  '-- Requer as três definições DEV originais instaladas no clone e confirmação do operador.',
  '-- Não habilita modo real, não instala demais funções nem migra dados.',
  'BEGIN;', 'SET LOCAL lock_timeout = \'3s\';', 'SET LOCAL statement_timeout = \'60s\';',
  'DO $guard$ BEGIN',
  "  IF current_setting('bigmais.ensaio_isolado',true) IS DISTINCT FROM 'sim' THEN RAISE EXCEPTION 'Ensaio isolado não confirmado'; END IF;",
  guard, 'END $guard$;',
  ...blocos.flatMap(({t,sql})=>[sql.trimEnd()+';','REVOKE ALL ON FUNCTION '+t.sig+' FROM PUBLIC, anon, authenticated, service_role;',...(t.service?['GRANT EXECUTE ON FUNCTION '+t.sig+' TO service_role;']:[])]),
  'ROLLBACK;', ''
 ].join('\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,output]=process.argv.slice(2);
 assert.ok(input&&output&&isAbsolute(input)&&isAbsolute(output),'Informe caminhos absolutos privados fora do repositório');
 const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok(![input,output].some(p=>resolve(p)===root||resolve(p).startsWith(root+'/')),'Não guardar definições no repositório');
 assert.notEqual(resolve(input),resolve(output));
 const sql=gerar(JSON.parse(readFileSync(input,'utf8')));
 writeFileSync(output,sql,{flag:'wx',mode:0o600});
 console.log('Ensaio parcial gerado com ROLLBACK; nenhuma conexão executada.');
}
