// Revisão de sete funções alteradas após o ensaio anterior.
// Não conecta a banco, não publica corpos de funções, não habilita grants.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformar} from './preparar-producao-oficial.mjs';
import {transformarDefinicao} from './preparar-origem-oficial.mjs';

export const alvos=Object.freeze([
  {
    "nome": "importar_pedidos_lote_v1",
    "esquema": "bigmais_exp",
    "tipos": "text, text, bigint, text, jsonb",
    "assinatura": "bigmais_exp.importar_pedidos_lote_v1(text, text, bigint, text, jsonb)",
    "hash": "46c1ed8069f35f53f70e5d5c4356f05c"
  },
  {
    "nome": "producao_exigir_lote_v2",
    "esquema": "bigmais_exp",
    "tipos": "bigmais_exp.acessos_auth_exp, jsonb",
    "assinatura": "bigmais_exp.producao_exigir_lote_v2(bigmais_exp.acessos_auth_exp, jsonb)",
    "hash": "33b527ec812da5ce026d5e4bed75afb5"
  },
  {
    "nome": "bigmais_exp_producao_coletor_v1",
    "esquema": "public",
    "tipos": "uuid, uuid, text, jsonb",
    "assinatura": "public.bigmais_exp_producao_coletor_v1(uuid, uuid, text, jsonb)",
    "hash": "7e5224b207d62f8ec7e5b3edc7a463da"
  },
  {
    "nome": "bigmais_exp_producao_consulta_v2",
    "esquema": "public",
    "tipos": "uuid, uuid, text",
    "assinatura": "public.bigmais_exp_producao_consulta_v2(uuid, uuid, text)",
    "hash": "4115b57999c223dd211b4cf73fc9f10d"
  },
  {
    "nome": "bigmais_exp_producao_departamentos_v1",
    "esquema": "public",
    "tipos": "uuid, uuid, text, jsonb",
    "assinatura": "public.bigmais_exp_producao_departamentos_v1(uuid, uuid, text, jsonb)",
    "hash": "bf270217886514f9ccd8f342f2acbfe3"
  },
  {
    "nome": "bigmais_exp_producao_homologar_v2",
    "esquema": "public",
    "tipos": "uuid, uuid, text, text, text, bigint, jsonb",
    "assinatura": "public.bigmais_exp_producao_homologar_v2(uuid, uuid, text, text, text, bigint, jsonb)",
    "hash": "bafe95faf32bf8d258d1baa554853efb"
  },
  {
    "nome": "bigmais_exp_producao_mutacao_v2",
    "esquema": "public",
    "tipos": "uuid, uuid, text, jsonb",
    "assinatura": "public.bigmais_exp_producao_mutacao_v2(uuid, uuid, text, jsonb)",
    "hash": "300499ab8e0c7f7a3c8d6231e4f3374b"
  }
]);
const gate="\n IF NOT bigmais_exp.producao_piloto_real_ativo() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operação oficial não habilitada';END IF;";
const payload=" IF jsonb_typeof(p_dados) IS DISTINCT FROM 'object' OR octet_length(p_dados::text)>60000 THEN RAISE EXCEPTION 'Requisição inválida';END IF;";
const consulta=" IF NOT FOUND OR v_acao IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Consulta não autorizada'; END IF;";
function requireMarkers(s,ms){for(const m of ms)assert.ok(s.includes(m),'Controle ausente: '+m)}
function inserir(s,marker){assert.equal(s.split(marker).length,2,'Marcador não único');assert.ok(!s.includes(gate),'Guarda já existente');return s.replace(marker,marker+gate)}
export function adaptar(nome,source){
 requireMarkers(source,['CREATE OR REPLACE FUNCTION ',"SET search_path TO ''"]);
 if(nome==='importar_pedidos_lote_v1'){
  requireMarkers(source,["current_user <> 'postgres'",'pg_advisory_xact_lock','30000000','sha256','p_revisao']);return source;
 }
 if(nome==='producao_exigir_lote_v2'){
  requireMarkers(source,['producao_exigir_lojas_v2','SELECT DISTINCT','30000000','BETWEEN 1 AND 2000']);return source;
 }
 if(nome==='bigmais_exp_producao_homologar_v2'){
  const s=transformarDefinicao(nome,source);
  requireMarkers(s,['producao_exigir_lote_v2','producao_autorizar_escrita_v2','OPERACAO_OFICIAL_V1','lojas_oficiais','Identificador reservado à massa fictícia']);
  return s;
 }
 if(nome==='bigmais_exp_producao_mutacao_v2'){
  requireMarkers(source,['producao_autorizar_escrita_v2','producao_exigir_itens_v2','producao_validar_grupo_designacao_v1','pg_advisory_xact_lock']);
  return inserir(source,payload);
 }
 const s=transformar(nome,source);
 if(nome==='bigmais_exp_producao_coletor_v1'){
  requireMarkers(s,['auth.sessions','pg_advisory_xact_lock','v_conciliar','v_dv','finalizar_revisao']);return inserir(s,payload);
 }
 if(nome==='bigmais_exp_producao_consulta_v2'){
  requireMarkers(s,["WHERE j->>'loja_id'=ANY(v_lojas)",'x=ANY(v_lojas)','producao_grupo_item_v1','auth.sessions']);return inserir(s,consulta);
 }
 if(nome==='bigmais_exp_producao_departamentos_v1'){
  requireMarkers(s,['RETURN public.bigmais_exp_producao_mutacao_v2','auth.sessions']);
  // transformar() já inclui a guarda no fluxo legado.
  assert.ok(s.includes(gate));return s;
 }
 throw Error('Alvo desconhecido');
}
export function preparar(rows){
 assert.equal(rows.length,alvos.length,'Catálogo parcial');
 return alvos.map(a=>{
  const found=rows.filter(r=>r.nome===a.nome&&r.esquema===a.esquema&&r.tipos===a.tipos);
  assert.equal(found.length,1,'Assinatura ausente ou duplicada');
  const r=found[0];assert.equal(r.hash,a.hash);assert.equal(createHash('md5').update(r.def,'utf8').digest('hex'),a.hash,'Definição alterada');
  return {...a,def:adaptar(a.nome,r.def)};
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,output]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok([input,output].every(p=>p&&isAbsolute(p)&&resolve(p)!==root&&!resolve(p).startsWith(root+sep)),'Use caminhos privados fora do repositório');
 assert.notEqual(resolve(input),resolve(output));
 // Fragmentos privados para o compositor; deliberadamente não é um SQL de execução.
 writeFileSync(output,JSON.stringify({status:'BLOQUEADO',funcoes:preparar(JSON.parse(readFileSync(input,'utf8')))},null,2)+'\n',{flag:'wx',mode:0o600});
 console.log('Sete definições revisadas, sem execução. Requer compositor e homologação isolada.');
}
