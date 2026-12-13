import test from 'node:test';
import assert from 'node:assert/strict';
import {criarHandler} from '../supabase/functions/bigmais-producao-dev/handler.mjs';

const uid='00000000-0000-4000-8000-000000000001';
const sid='00000000-0000-4000-8000-000000000002';
const t='e30.'+Buffer.from(JSON.stringify({sub:uid,role:'authenticated',session_id:sid})).toString('base64url')+'.sig';
const base='https://lnvasplogizmwksncqhs.supabase.co';
const lojas=[{id:'loja-a',numero:'9',rotulo:'Loja 9 - Teste'}];
const env=k=>({SUPABASE_URL:base,SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({default:'sb_publishable_'+ 'teste'}),SUPABASE_SECRET_KEYS:JSON.stringify({default:'sb_secret_'+ 'teste'})}[k]);
function ambiente({habilitado=true,omitirFlag=false,escrita=true,importacao=escrita,negar=false,areaResposta,uidResposta=uid,lojasContexto=lojas,normalizarTeste,cryptoTeste=crypto,pilotoReal=false,pilotoBanco=pilotoReal}={}){
 const log=[];
 const fetcher=async(url,o)=>{
  const path=url.slice(base.length),body=o.body?JSON.parse(o.body):null;
  log.push({path,body});
  if(path==='/auth/v1/user')return Response.json({id:uidResposta,email:'teste@example.com'});
  if(path.endsWith('contexto_v2')){
   if(negar)return Response.json({}, {status:403});
   return Response.json({modo:'PREVIA',gravacao_liberada:false,revisao:'0',lojas:lojasContexto,piloto_real:pilotoBanco,area:areaResposta??body.p_area,administrador:false,acoes:['consultar_pedidos_producao']});
  }
  if(path.endsWith('contexto_v1'))return Response.json({modo:'PREVIA',gravacao_liberada:false,revisao:'0',lojas,piloto_real:pilotoBanco});
  if(path.endsWith('consulta_v2'))return Response.json({modo:'DEPARTAMENTOS',homologacao:true,area:body.p_area,itens:[],designacoes:[],colaboradores:[],habilitacoes:[]});
  if(/painel_v[12]$/.test(path))return Response.json({modo:body.p_pedido_pk?'DETALHE':'PAINEL',homologacao:true});
  if(path.endsWith('historico_v2'))return Response.json([]);
  if(path.endsWith('atualizar_base_pedidos_v1'))return Response.json({importacao_id:'1',reenvio:false,homologacao:true,piloto_real:pilotoBanco,pedidos:1,itens:1,novos:1,alterados:0,inalterados:0});
  if(path.endsWith('homologar_v2'))return Response.json({importacao_id:'1',reenvio:false,homologacao:true,piloto_real:pilotoBanco});
  if(path.endsWith('mutacao_v2'))return Response.json({modo:({designar:'DESIGNACAO',cancelar:'CANCELAMENTO',complementar:'COMPLEMENTO',conferir_retirada:'RETIRADA'})[body.p_operacao],homologacao:true});
  throw Error('RPC inesperada: '+path);
 };
 const handler=criarHandler({env,fetcher,cryptoImpl:cryptoTeste,gravacao:true,normalizar:normalizarTeste??(()=>{throw Error('normalização inesperada')}),...(omitirFlag?{}:{permissoesV2:habilitado}),permissoesV2Escrita:escrita,permissoesV2Importacao:importacao,pilotoReal});
 const chamar=async d=>handler(new Request(base+'/functions/v1/test',{method:'POST',headers:{authorization:'Bearer '+t,'content-type':'application/json'},body:JSON.stringify(d)}));
 return {log,chamar};
}
test('contrato v2 fica fechado por padrão e não alcança RPC operacional',async()=>{
 const a=ambiente({omitirFlag:true});
 // Verifica explicitamente o modo desativado, inclusive tentativas de escolha de área.
 const b=ambiente({habilitado:false});
 for(const d of [{op:'contexto_v2',area:'painel'},{op:'painel_v2',filtros:{}},{op:'consulta_area_v2',area:'mapas'}])assert.equal((await b.chamar(d)).status,403);
 assert.ok(b.log.every(x=>x.path==='/auth/v1/user'));
 assert.equal((await a.chamar({op:'contexto_v2',area:'painel'})).status,403);
 assert.ok(a.log.every(x=>x.path==='/auth/v1/user'));
});
test('encaminhamento v2 por área e operação, sem identidade fornecida pelo navegador',async()=>{
 const casos=[
  [{op:'contexto_v2',area:'mapas'},'mapas','contexto_v2'],
  [{op:'consulta_area_v2',area:'relatorio'},'relatorio','consulta_v2'],
  [{op:'painel_v2',filtros:{}},'painel','painel_v2'],
  [{op:'detalhe_v2',pedido_pk:'1'},'painel','painel_v2'],
  [{op:'historico_v2'},'importacao','historico_v2'],
  [{op:'designar_v2',dados:{}},'departamentos','mutacao_v2'],
  [{op:'cancelar_designacao_v2',dados:{}},'designacoes','mutacao_v2'],
  [{op:'complementar_designacao_v2',dados:{}},'designacoes','mutacao_v2'],
  [{op:'conferir_retirada_v2',dados:{}},'designacoes','mutacao_v2'],
 ];
 for(const [d,area,rpc] of casos){
  const a=ambiente();
  assert.equal((await a.chamar(d)).status,200,JSON.stringify(d));
  assert.equal(a.log[1].body.p_area,area);
  assert.ok(a.log.at(-1).path.endsWith(rpc));
  for(const x of a.log.slice(1)){assert.equal(x.body.p_auth_id,uid);assert.equal(x.body.p_session_id,sid);}
 }
});
test('nega contexto, área inválida, habilitação e tentativa de identidade adulterada',async()=>{
 for(const d of [{op:'consulta_area_v2',area:'painel'},{op:'habilitar_separador_v2',dados:{}},{op:'contexto_v2',area:'painel',p_auth_id:'outro'},{op:'painel_v2',filtros:{},p_auth_id:'outro'}]){
  const a=ambiente();assert.equal((await a.chamar(d)).status,400);assert.ok(!a.log.some(x=>/painel_v2$|mutacao_v2$|consulta_v2$/.test(x.path)));
 }
 for(const config of [{negar:true},{areaResposta:'mapas'},{uidResposta:sid}]){
  const a=ambiente(config);assert.ok([401,403].includes((await a.chamar({op:'painel_v2',filtros:{}})).status));assert.ok(!a.log.some(x=>x.path.endsWith('painel_v2')));
 }
});
test('requisição antiga continua no contrato v1',async()=>{
 const a=ambiente({habilitado:false});
 assert.equal((await a.chamar({op:'painel',filtros:{}})).status,200);
 assert.ok(a.log[1].path.endsWith('contexto_v1'));
 assert.ok(a.log[2].path.endsWith('painel_v1'));
});

test('modo de leitura permite consultas e bloqueia qualquer operação v2 de importação e escrita',async()=>{
 const a=ambiente({escrita:false});
 assert.equal((await a.chamar({op:'consulta_area_v2',area:'mapas'})).status,200);
 for(const d of [{op:'contexto_v2',area:'importacao'},{op:'historico_v2'},{op:'previa_v2'},{op:'confirmar_v2'},...['designar','cancelar_designacao','complementar_designacao','conferir_retirada'].map(op=>({op:op+'_v2',dados:{}}))]){
  const b=ambiente({escrita:false});
  assert.equal((await b.chamar(d)).status,403,JSON.stringify(d));
  assert.ok(b.log.every(x=>x.path==='/auth/v1/user'));
 }
});

test('gestão delegada não habilita a importação v2',async()=>{
 const a=ambiente({escrita:true,importacao:false});
 for(const op of ['designar','cancelar_designacao','complementar_designacao','conferir_retirada'])assert.equal((await a.chamar({op:op+'_v2',dados:{}})).status,200);
 for(const d of [{op:'contexto_v2',area:'importacao'},{op:'historico_v2'},{op:'previa_v2'},{op:'confirmar_v2'}]){
  const b=ambiente({escrita:true,importacao:false});
  assert.equal((await b.chamar(d)).status,403);
  assert.ok(b.log.every(x=>x.path==='/auth/v1/user'));
 }
});

test('importação delegada confere escopo, prova de prévia e rejeita arquivos não homologados',async()=>{
 const completo=Buffer.from('completo de teste').toString('base64'),rotas=Buffer.from('rotas de teste').toString('base64');
 const norm={resumo:{itens:1},pedidos:[{pedido:{loja_id:'loja-a'},itens:[{}]}]};
 const a=ambiente({normalizarTeste:()=>norm});
 const p=await a.chamar({op:'previa_v2',completo,rotas});
 assert.equal(p.status,200);
 const v=await p.json();assert.equal(v.homologacao,false);assert.equal(v.gravacao_liberada,false);
 assert.equal((await a.chamar({op:'confirmar_v2',completo,rotas,revisao:v.revisao,prova:v.prova,confirmacao:'EXP'})).status,423);
 const b=ambiente({normalizarTeste:()=>({...norm,pedidos:[{pedido:{loja_id:'loja-externa'},itens:[{}]}]})});
 assert.equal((await b.chamar({op:'previa_v2',completo,rotas})).status,403);
 assert.ok(![...a.log,...b.log].some(x=>x.path.endsWith('homologar_v2')));
});

test('piloto real exige sinal do banco e da Edge, prova e escopo; administrador usa contrato v2',async()=>{
 const completo=Buffer.from('completo piloto').toString('base64'),rotas=Buffer.from('rotas piloto').toString('base64');
 const norm={resumo:{itens:1},pedidos:[{pedido:{loja_id:'loja-a',pedido_id:'123456'},itens:[{}]}]};
 for(const [pilotoReal,pilotoBanco] of [[false,true],[true,false]]){
  const a=ambiente({pilotoReal,pilotoBanco,normalizarTeste:()=>norm});
  assert.equal((await a.chamar({op:'previa_v2',completo,rotas})).status,423);
 }
 for(const suffix of ['', '_v2']){
  const a=ambiente({pilotoReal:true,normalizarTeste:()=>norm});
  const p=await a.chamar({op:'previa'+suffix,completo,rotas});
  assert.equal(p.status,200);const v=await p.json();
  assert.equal(v.piloto_real,true);assert.equal(v.gravacao_liberada,true);
  const d={op:'confirmar'+suffix,completo,rotas,revisao:v.revisao,prova:v.prova,confirmacao:'EXP'};
  assert.equal((await a.chamar({...d,rotas:Buffer.from('outro').toString('base64')})).status,409);
  assert.equal((await a.chamar(d)).status,200);
  assert.ok(a.log.at(-1).path.endsWith('atualizar_base_pedidos_v1'));
  assert.equal(a.log.at(-1).body.p_origem,'PRODUCAO');
 }
 const b=ambiente({pilotoReal:true,normalizarTeste:()=>({...norm,pedidos:[{pedido:{loja_id:'loja-externa',pedido_id:'123'},itens:[{}]}]})});
 assert.equal((await b.chamar({op:'previa_v2',completo,rotas})).status,403);
 const c=ambiente({pilotoReal:true,normalizarTeste:()=>({...norm,pedidos:[{pedido:{loja_id:'loja-a',pedido_id:'999999990001'},itens:[{}]}]})});
 assert.equal((await c.chamar({op:'previa_v2',completo,rotas})).status,423);
});

test('atualização global nas solicitações exige permissão, escopo e usa o mesmo gravador',async()=>{
 const completo=Buffer.from('completo piloto').toString('base64'),rotas=Buffer.from('rotas piloto').toString('base64');
 const d={op:'base_atualizar',completo,rotas};
 const norm={resumo:{itens:1,ignorados:2},pedidos:[{pedido:{loja_id:'loja-a',pedido_id:'123456'},itens:[{}]}]};
 const a=ambiente({pilotoReal:true,normalizarTeste:(c,r,l,priv,alvo,escopo)=>{assert.equal(priv,true);assert.equal(alvo,undefined);assert.equal(escopo,true);return norm;}});
 const resp=await a.chamar(d);assert.equal(resp.status,200);
 const x=await resp.json();assert.equal(x.modo,'BASE_ATUALIZADA');assert.equal(x.resultado.ignorados,2);
 assert.equal(a.log.at(-1).body.p_origem,'SOLICITACOES');assert.equal(a.log.at(-1).body.p_auth_id,uid);
 for(const cfg of [{importacao:false},{negar:true}]){
  const b=ambiente({pilotoReal:true,...cfg,normalizarTeste:()=>norm});assert.equal((await b.chamar(d)).status,403);assert.ok(!b.log.some(x=>x.path.endsWith('atualizar_base_pedidos_v1')));
 }
 const b=ambiente({pilotoReal:true,normalizarTeste:()=>({...norm,pedidos:[{pedido:{loja_id:'loja-externa'},itens:[{}]}]})});
 assert.equal((await b.chamar(d)).status,403);
 assert.ok(!b.log.some(x=>x.path.endsWith('atualizar_base_pedidos_v1')));
});
