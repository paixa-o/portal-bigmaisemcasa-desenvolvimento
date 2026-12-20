import test from 'node:test';
import assert from 'node:assert/strict';
import {criarHandler} from '../supabase/functions/bigmais-producao-dev/handler.mjs';

const base='https://lnvasplogizmwksncqhs.supabase.co';
const uid='11111111-1111-4111-8111-111111111111';
const sid='22222222-2222-4222-8222-222222222222';
const payload=Buffer.from(JSON.stringify({sub:uid,session_id:sid,role:'authenticated'})).toString('base64url');
const token=['eyJhbGciOiJub25lIn0',payload,'c2lnbmF0dXJl'].join('.');
const origem='https://paixa-o.github.io';
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json'}});
const resultado={homologacao:true,modo:'DEPARTAMENTOS',area:'departamentos',revisao:'1',itens:[],designacoes:[],colaboradores:[],habilitacoes:[],status_elegiveis:[],diagnostico:{}};
const contexto={modo:'PREVIA',gravacao_liberada:false,revisao:'1',lojas:[{id:'l8',numero:'8',rotulo:'Loja 8'}],area:'departamentos',administrador:false,acoes:['consultar_separacao_producao'],piloto_real:true};
function preparar({negado=false}={}){
 const calls=[];
 const fetcher=async (url,config)=>{
  const pathname=new URL(url).pathname,cuerpo=JSON.parse(config.body||'{}');
  calls.push({pathname,body:cuerpo,method:config.method});
  if(pathname==='/auth/v1/user')return json({id:uid,email:'teste@example.com'});
  if(pathname.endsWith('/bigmais_exp_producao_contexto_v2'))return json(contexto);
  if(pathname.endsWith('/bigmais_exp_producao_consulta_operacional_v3'))return negado?json({message:'Acesso nao autorizado'},403):json(resultado);
  if(pathname.endsWith('/bigmais_exp_producao_admin_operacional_v4'))return negado?json({message:'Acesso nao autorizado'},403):json(resultado);
  throw Error('Endpoint imprevisto: '+pathname);
 };
 const env=n=>({
  SUPABASE_URL:base,
  SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({default:'sb_publishable_abc_teste'}),
  SUPABASE_SECRET_KEYS:JSON.stringify({default:'sb_secret_abc_teste'})
 }[n]||'');
 const handler=criarHandler({env,fetcher,cryptoImpl:globalThis.crypto,normalizar:()=>{throw Error('Importação inesperada');},permissoesV2:true,pilotoReal:true});
 const enviar=async(body)=>{const req=new Request('https://localhost/',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+token,'origin':origem},body:JSON.stringify(body)});const r=await handler(req);return {status:r.status,body:await r.json()};};
 return {enviar,calls};
}
test('consulta v3 só aceita Hoje/Amanhã e áreas operacionais',async()=>{
 const {enviar,calls}=preparar();
 const r=await enviar({op:'consulta_operacional_v3',area:'departamentos',periodo:'hoje'});
 assert.equal(r.status,200);assert.equal(r.body.ok,true);assert.deepEqual(r.body.itens,[]);
 assert(calls.some(c=>c.pathname.endsWith('/bigmais_exp_producao_contexto_v2')));
 const rpc=calls.find(c=>c.pathname.endsWith('/bigmais_exp_producao_consulta_operacional_v3'));
 assert.deepEqual(rpc.body,{p_auth_id:uid,p_session_id:sid,p_area:'departamentos',p_periodo:'hoje'});
 const antes=calls.length;
 const inv=await enviar({op:'consulta_operacional_v3',area:'departamentos',periodo:'ontem'});
 assert.equal(inv.status,400);assert.equal(calls.length,antes+1);
});
test('consulta v4 só aceita Admin hoje/amanhã e não encaminha escrita',async()=>{
 const {enviar,calls}=preparar();
 const r=await enviar({op:'consulta_admin_operacional_v4',periodo:'amanha'});
 assert.equal(r.status,200);assert.equal(r.body.ok,true);
 const rpc=calls.find(c=>c.pathname.endsWith('/bigmais_exp_producao_admin_operacional_v4'));
 assert.deepEqual(rpc.body,{p_auth_id:uid,p_session_id:sid,p_periodo:'amanha'});
 assert(!calls.some(c=>c.pathname.includes('mutacao')));
 const inv=await enviar({op:'consulta_admin_operacional_v4',periodo:'todos'});
 assert.equal(inv.status,400);
});
test('falha de RPC v3 e v4 não confirma consulta',async()=>{
 const {enviar}=preparar({negado:true});
 for(const p of [{op:'consulta_admin_operacional_v4',periodo:'hoje'},{op:'consulta_operacional_v3',area:'departamentos',periodo:'amanha'}]){
  const r=await enviar(p);assert.equal(r.body.ok,false);assert.notEqual(r.status,200);
 }
});
