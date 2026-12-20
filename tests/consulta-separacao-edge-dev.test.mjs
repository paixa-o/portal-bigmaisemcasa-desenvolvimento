import test from 'node:test';
import assert from 'node:assert/strict';
import {criarHandler} from '../supabase/functions/bigmais-consulta-separacao-dev/handler.mjs';
const BASE='https://lnvasplogizmwksncqhs.supabase.co';
function montar({rpc={pedido:'12345678',itens:[{sku:'123',descricao:'Teste',quantidade:1,status:'PENDENTE'}]},status=200,url=BASE,secret='token-de-teste'}={}){
 const calls=[];const env=n=>n==='SUPABASE_URL'?url:n==='SUPABASE_SERVICE_ROLE_KEY'?secret:'';
 const fetcher=async(endpoint,opts)=>{calls.push({endpoint,opts});return new Response(JSON.stringify(rpc),{status,headers:{'Content-Type':'application/json'}});};
 const handler=criarHandler({env,fetcher,cryptoImpl:globalThis.crypto});
 const enviar=async(body,{origin='https://paixa-o.github.io',method='POST',headers={}}={})=>{
  const request=new Request('https://example.test/',{method,headers:{origin,'content-type':'application/json','cf-connecting-ip':'127.0.0.1',...headers},body:method==='POST'?typeof body==='string'?body:JSON.stringify(body):undefined});
  const r=await handler(request);return {status:r.status,body:r.status===204?null:await r.json(),headers:r.headers};
 };
 return {calls,enviar};
}
test('DEV: pedido válido envia somente número e hash à RPC privada e retorna itens',async()=>{
 const {calls,enviar}=montar();
 const r=await enviar({pedido:'12345678'});
 assert.equal(r.status,200);assert.equal(r.body.itens.length,1);
 assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.equal(r.headers.get('Access-Control-Allow-Origin'),'https://paixa-o.github.io');
 assert.equal(calls.length,1);assert.equal(calls[0].endpoint,BASE+'/rest/v1/rpc/bigmais_consultar_separacao_v1');
 const body=JSON.parse(calls[0].opts.body);
 assert.equal(body.p_pedido,'12345678');
 assert.match(body.p_origem,/^[a-f0-9]{64}$/);
 assert.notEqual(body.p_origem,'127.0.0.1');
 assert(!JSON.stringify(r.body).includes('token-de-teste'));
});
test('DEV: origem inválida, método e dados inadequados não acessam banco',async()=>{
 const {calls,enviar}=montar();
 assert.equal((await enviar({pedido:'12345678'},{origin:'https://portalbigmaisemcasa.com.br'})).status,403);
 assert.equal((await enviar(null,{method:'GET'})).status,405);
 assert.equal((await enviar({pedido:'123'})).status,400);
 assert.equal((await enviar({pedido:'12345678',id:'extra'})).status,400);
 assert.equal((await enviar({pedido:12345678})).status,400);
 assert.equal((await enviar('{"pedido":"'+('9'.repeat(300))+'"}')).status,400);
 assert.equal(calls.length,0);
});
test('DEV: preflight CORS não consulta banco',async()=>{
 const {calls,enviar}=montar();
 assert.equal((await enviar(null,{method:'OPTIONS'})).status,204);
 assert.equal(calls.length,0);
});
test('DEV: erros e limites distinguem código e não vazam dados',async()=>{
 for(const [payload,status,expected] of [
  [{erro:'nao_encontrado'},200,404],
  [{erro:'limite'},200,429],
  [{erro:'entrada'},200,400],
  [{nao:'pode'},200,503],
  [null,500,503]
 ]){
   const {enviar}=montar({rpc:payload,status});
   const r=await enviar({pedido:'12345678'});
   assert.equal(r.status,expected);
   assert.equal(r.body.erro,expected===503?'indisponivel':payload.erro);
 }
});
test('DEV: não aceita API de produção nem falta da chave do servidor',async()=>{
 for(const cfg of [
  {url:'https://vhjmucuhtgljqskxuhim.supabase.co'},
  {secret:''}
 ]){
  const {calls,enviar}=montar(cfg);
  const r=await enviar({pedido:'12345678'});
  assert.equal(r.status,503);
  assert.equal(calls.length,0);
 }
});
