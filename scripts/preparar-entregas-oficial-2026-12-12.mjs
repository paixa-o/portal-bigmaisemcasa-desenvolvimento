// Reconciliação privada de fechamento mensal e chapas. Sem conexão, sem deploy, sem grants.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
export const alvos=Object.freeze([
  {
    "assinatura": "bigmais_exp.competencia_bloqueada_v1(date, text)",
    "nome": "competencia_bloqueada_v1",
    "esquema": "bigmais_exp",
    "tipos": "date, text",
    "hashDev": "a86f786643e0189d0b466f01f31121c4",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "bigmais_exp.competencias_entregas c",
      "bigmais_exp.competencias_entregas_lojas_v1 c",
      "c.loja=p_loja"
    ]
  },
  {
    "assinatura": "bigmais_exp.competencia_global_guard_v1()",
    "nome": "competencia_global_guard_v1",
    "esquema": "bigmais_exp",
    "tipos": "",
    "hashDev": "21f7b898d176f5a426a8fae7aedd55e2",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "competencias_entregas_lojas_v1",
      "c.mes=NEW.mes",
      "23514"
    ]
  },
  {
    "assinatura": "bigmais_exp.competencia_historico_fechar_v1()",
    "nome": "competencia_historico_fechar_v1",
    "esquema": "bigmais_exp",
    "tipos": "",
    "hashDev": "acdb861ec7da1af388ce97eeb15dd404",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "INSERT INTO bigmais_exp.competencias_entregas_historico_v1",
      "to_jsonb(NEW)",
      "NEW.fechado_por"
    ]
  },
  {
    "assinatura": "bigmais_exp.competencia_loja_guard_v1()",
    "nome": "competencia_loja_guard_v1",
    "esquema": "bigmais_exp",
    "tipos": "",
    "hashDev": "39a83006c4fe9ef3a564781cc05f54c5",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "bigmais_exp.competencias_entregas c",
      "l.id=NEW.loja_id",
      "23514"
    ]
  },
  {
    "assinatura": "bigmais_exp.competencia_rotulo_loja_guard_v1()",
    "nome": "competencia_rotulo_loja_guard_v1",
    "esquema": "bigmais_exp",
    "tipos": "",
    "hashDev": "7b29faa97646b77c5ff762c9dc0158a1",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "(NEW.nome,NEW.numero) IS DISTINCT FROM (OLD.nome,OLD.numero)",
      "c.loja_id=OLD.id",
      "23514"
    ]
  },
  {
    "assinatura": "bigmais_exp.proteger_competencia_exp()",
    "nome": "proteger_competencia_exp",
    "esquema": "bigmais_exp",
    "tipos": "",
    "hashDev": "2efc8ba41d363b30701ef9ff7cd9e44f",
    "hashOficial": "437d4bf4cf7e39404e1e07d18205c3a4",
    "decisao": "candidato-ensaio",
    "marcadores": [
      "competencia_bloqueada_v1(OLD.data,OLD.loja)",
      "competencia_bloqueada_v1(NEW.data,NEW.loja)"
    ]
  },
  {
    "assinatura": "bigmais_exp.sincronizar_chapa_entregas_v1()",
    "nome": "sincronizar_chapa_entregas_v1",
    "esquema": "bigmais_exp",
    "tipos": "",
    "hashDev": "904a37420e3e81a01562dfefcba0e05a",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "auth.uid() IS NULL",
      "nullif(btrim(x.entregador_chapa),'') IS NULL",
      "NOT bigmais_exp.competencia_bloqueada_v1(x.data,x.loja)",
      "bigmais_exp.pode_exp('editar_usuarios',x.loja)",
      "SET entregador_chapa=NEW.chapa",
      "pg_advisory_xact_lock",
      "bigmais_exp.auditoria"
    ]
  },
  {
    "assinatura": "bigmais_exp.validar_chapa_inicial_v1(text, text, uuid)",
    "nome": "validar_chapa_inicial_v1",
    "esquema": "bigmais_exp",
    "tipos": "text, text, uuid",
    "hashDev": "3e4d32cf834f4d14525beb8ad7b35953",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "e.id<>p_id",
      "upper(btrim(e.chapa))=p_chapa",
      "l.auth_id IS DISTINCT FROM p_auth",
      "23505"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_competencia_acao_v2(date, text, text, text, text)",
    "nome": "bigmais_exp_competencia_acao_v2",
    "esquema": "public",
    "tipos": "date, text, text, text, text",
    "hashDev": "5becf4c6d293aa28e3ef640cdc276b12",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "pg_advisory_xact_lock(902038,1)",
      "pg_advisory_xact_lock(902028,1)",
      "p_revisao",
      "bigmais_exp.raiz54(auth.uid())",
      "BETWEEN 10 AND 500",
      "bigmais_exp.auditoria",
      "competencias_entregas_historico_v1"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_competencia_relatorio_v2(date, text)",
    "nome": "bigmais_exp_competencia_relatorio_v2",
    "esquema": "public",
    "tipos": "date, text",
    "hashDev": "d3946af35abeddff92e9c317485fec42",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "auth.uid() IS NULL",
      "pode_exp('consultar_entregas'",
      "pode_exp('emitir_relatorios'",
      "competencia_bloqueada_v1"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_competencia_resumo_v2(date, text)",
    "nome": "bigmais_exp_competencia_resumo_v2",
    "esquema": "public",
    "tipos": "date, text",
    "hashDev": "865c9d7cb4f2400a9a535a2331687ffb",
    "hashOficial": null,
    "decisao": "candidato-ensaio",
    "marcadores": [
      "acao_global46('fechar_competencias')",
      "pode_exp('fechar_competencias',p_loja)",
      "Chapa ausente",
      "Comissão divergente",
      "bigmais_exp.raiz54(auth.uid())"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_excluir_entrega(text, text)",
    "nome": "bigmais_exp_excluir_entrega",
    "esquema": "public",
    "tipos": "text, text",
    "hashDev": "29abe71ca8a685ab6c5f276e186cadda",
    "hashOficial": "fb61f348765979f1f71e9e2f0de6b1b1",
    "decisao": "candidato-ensaio",
    "marcadores": [
      "pode_exp('consultar_entregas',x.loja)",
      "pode_exp('excluir_entregas',x.loja)",
      "FOR UPDATE",
      "competencia_bloqueada_v1(v_linha.data,v_linha.loja)",
      "IS DISTINCT FROM p_revisao",
      "bigmais_exp.auditoria"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_ler_entrega_edicao(text)",
    "nome": "bigmais_exp_ler_entrega_edicao",
    "esquema": "public",
    "tipos": "text",
    "hashDev": "71c1ac7f60985c585d9895a5c35cf238",
    "hashOficial": "4d7f0b4ff8e7e8a9058da8a9e25665c7",
    "decisao": "candidato-ensaio",
    "marcadores": [
      "pode_exp('consultar_entregas',x.loja)",
      "pode_exp('editar_entregas',x.loja)",
      "competencia_bloqueada_v1(v_linha.data,v_linha.loja)"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_ler_exclusao_entrega(text)",
    "nome": "bigmais_exp_ler_exclusao_entrega",
    "esquema": "public",
    "tipos": "text",
    "hashDev": "cefdf140993f297dc28c9de854c46501",
    "hashOficial": "0ad3037d419916d73cd5e8595c9565b6",
    "decisao": "candidato-ensaio",
    "marcadores": [
      "pode_exp('consultar_entregas',x.loja)",
      "pode_exp('excluir_entregas',x.loja)",
      "competencia_bloqueada_v1(v_linha.data,v_linha.loja)"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_minhas_entregas(date, date, integer, date, text)",
    "nome": "bigmais_exp_minhas_entregas",
    "esquema": "public",
    "tipos": "date, date, integer, date, text",
    "hashDev": "251fc58253bec51e90ab0669a167b943",
    "hashOficial": "cc809867c6932d4e5fdb6a9c08ee7867",
    "decisao": "candidato-ensaio",
    "marcadores": [
      "competencia_bloqueada_v1(x.data,x.loja)"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_minhas_entregas_dev812(text, text, text, date, date, integer, date, text)",
    "nome": "bigmais_exp_minhas_entregas_dev812",
    "esquema": "public",
    "tipos": "text, text, text, date, date, integer, date, text",
    "hashDev": "d974bf9bd6e2760c7962a35dd98e7123",
    "hashOficial": "92edba21b6be116a12731da0a104ac2a",
    "decisao": "candidato-ensaio",
    "marcadores": [
      "competencia_bloqueada_v1(x.data,x.loja)"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_minhas_ficticias5(text, text, text, date, date, integer, date, text)",
    "nome": "bigmais_exp_minhas_ficticias5",
    "esquema": "public",
    "tipos": "text, text, text, date, date, integer, date, text",
    "hashDev": "692b43fc1c49790c9dd99dae98a584d5",
    "hashOficial": "14cd7b23fee66a7871e7e1ad1504b6fa",
    "decisao": "preservar-oficial",
    "marcadores": [
      "Experimental"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_salvar_entregador(uuid, text, text, text, text, text, text, text, text, text)",
    "nome": "bigmais_exp_salvar_entregador",
    "esquema": "public",
    "tipos": "uuid, text, text, text, text, text, text, text, text, text",
    "hashDev": "0989bd3c7f2839724b86b4aeea3a909b",
    "hashOficial": "3b65b4e45d78698e45b70ea5c6eb2d99",
    "decisao": "candidato-ensaio",
    "marcadores": [
      "Chapa fixa para preservar identidade",
      "validar_chapa_inicial_v1(p_id,p_chapa,NULL)",
      "Preencha a chapa pela gestão de funcionários",
      "SET chapa=p_chapa"
    ]
  },
  {
    "assinatura": "public.bigmais_exp_salvar_funcionario48(uuid, text, text, text, text, text, text)",
    "nome": "bigmais_exp_salvar_funcionario48",
    "esquema": "public",
    "tipos": "uuid, text, text, text, text, text, text",
    "hashDev": "4adf6c8592a5d17a0b682041c2f53450",
    "hashOficial": "8071d5c07e3a66f26ea775455e04a40d",
    "decisao": "candidato-ensaio",
    "marcadores": [
      "Chapa existente preservada",
      "validar_chapa_inicial_v1(p_entregador_id,p_chapa,p_auth_id)",
      "SET chapa=p_chapa"
    ]
  }
]);
const hash=s=>createHash('md5').update(s,'utf8').digest('hex');
const chave=r=>r.esquema+'.'+r.nome+'('+r.tipos+')';
export function preparar(oficial,dev){
 const index=rows=>{assert.ok(Array.isArray(rows));const m=new Map(rows.map(r=>[chave(r),r]));assert.equal(m.size,rows.length,'Assinaturas duplicadas');return m};
 const o=index(oficial),d=index(dev);
 assert.equal(o.size,9,'Base oficial incompleta');assert.equal(d.size,19,'Catálogo DEV incompleto');
 return alvos.map(a=>{
  const x=d.get(a.assinatura),y=o.get(a.assinatura);
  assert.ok(x);assert.equal(x.hash,a.hashDev);assert.equal(hash(x.def),a.hashDev);
  if(a.hashOficial){assert.ok(y);assert.equal(y.hash,a.hashOficial);assert.equal(hash(y.def),a.hashOficial)}
  else assert.ok(!y,'Assinatura inesperada no oficial');
  const def=a.decisao==='preservar-oficial'?y.def:x.def;
  assert.ok(def.startsWith('CREATE OR REPLACE FUNCTION '));assert.ok(def.includes("SET search_path TO ''"));
  for(const marker of a.marcadores)assert.ok(def.includes(marker),'Controle ausente: '+a.nome+' / '+marker);
  // O compositor instala somente candidatos. A função de massa fictícia permanece intocada.
  return {assinatura:a.assinatura,decisao:a.decisao,def};
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [official,dev,out]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok([official,dev,out].every(p=>p&&isAbsolute(p)&&resolve(p)!==root&&!resolve(p).startsWith(root+sep)),'Use caminhos privados externos ao repositório');
 assert.equal(new Set([official,dev,out].map(p=>resolve(p))).size,3);
 const ler=p=>JSON.parse(readFileSync(p,'utf8'));
 const funcoes=preparar(ler(official),ler(dev));
 writeFileSync(out,JSON.stringify({status:'BLOQUEADO',funcoes},null,2)+'\n',{flag:'wx',mode:0o600});
 console.log('18 candidatos e uma preservação, sem execução ou alteração de grants.');
}
