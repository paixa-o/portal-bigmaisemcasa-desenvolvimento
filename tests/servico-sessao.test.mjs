import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const base='https://example.invalid',chave='chave-publica-ficticia',jwt='token-ficticio';
const sessao={login:'teste',tipo:'interno',refresh:'refresh-ficticio'};
const ref="function encerrarAnterior(){    fetch(BASE + '/auth/v1/logout?scope=local', {\n      method: 'POST',\n      headers: { apikey: api, Authorization: 'Bearer ' + antigo },\n      cache: 'no-store',\n      credentials: 'omit',\n      redirect: 'error',\n      signal: AbortSignal.timeout(12000),\n    }).catch(() => {});}\nasync function solicitarRenovacao606(s) {\n  const r = await fetch(BASE + '/functions/v1/bigmais-autenticacao', {\n    method: 'POST',\n    headers: { apikey: EDGE_PUBLIC_KEY, 'Content-Type': 'application/json' },\n    body: JSON.stringify({\n      op: 'renovarSessaoPortal',\n      dados: { login: s.login, tipo: s.tipo, refresh_token: s.refresh },\n    }),\n    cache: 'no-store',\n    credentials: 'omit',\n    redirect: 'error',\n    signal: AbortSignal.timeout(30000),\n  });\n  if (r.status === 400 || r.status === 401 || r.status === 403) {\n    const e = Error('Acesso ou sessão não está mais disponível. Entre novamente.');\n    e.definitivo = true;\n    throw e;\n  }\n  if (!r.ok) throw Error('Não foi possível renovar a autenticação.');\n  const d = await r.json();\n  return portalValidarRespostaRenovacao(s, d);\n}\nasync function conferirAcesso606(s, novo) {\n  if (s.tipo !== 'interno') return;\n  const r = await fetch(BASE + '/rest/v1/rpc/bigmais_exp_contexto_acesso', {\n    method: 'POST',\n    headers: {\n      apikey: EDGE_PUBLIC_KEY,\n      Authorization: 'Bearer ' + novo.token,\n      'Content-Type': 'application/json',\n      'Content-Profile': 'public',\n      'Accept-Profile': 'public',\n    },\n    body: '{}',\n    cache: 'no-store',\n    credentials: 'omit',\n    redirect: 'error',\n    signal: AbortSignal.timeout(15000),\n  });\n  if (r.status === 401 || r.status === 403) {\n    const e = Error('Acesso revogado. Entre novamente.');\n    e.definitivo = true;\n    throw e;\n  }\n  if (!r.ok) throw Error('Não foi possível conferir as permissões.');\n  const ctx = contextoValido(await r.json());\n  if (portalAssinaturaPermissoes(ctx) !== portalAssinaturaPermissoes(permissions)) {\n    const e = Error('Suas permissões foram alteradas. Entre novamente para atualizar seu acesso.');\n    e.definitivo = true;\n    throw e;\n  }\n}\nasync function chamadaRecuperacao819(op, dados, jwt = '') {\n  const headers = { apikey: EDGE_PUBLIC_KEY, 'Content-Type': 'application/json' };\n  if (jwt) headers.Authorization = 'Bearer ' + jwt;\n  const nomes = {\n    emitir: 'emitirLinkRecuperacaoNativo819',\n    solicitar: 'solicitarRedefinicaoDev819',\n    listar: 'listarRedefinicoesDev819',\n    encerrar: 'encerrarRedefinicaoDev819',\n  };\n  if (!Object.hasOwn(nomes, op)) throw Error('Operação inválida.');\n  let resp;\n  try {\n    resp = await fetch(BASE + '/functions/v1/bigmais-recuperacao', {\n      method: 'POST',\n      headers,\n      body: JSON.stringify({ op: nomes[op], dados }),\n      cache: 'no-store',\n      credentials: 'omit',\n      redirect: 'error',\n      signal: AbortSignal.timeout(60000),\n    });\n  } catch {\n    throw Error('Não foi possível comunicar com o servidor. Confira o resultado antes de repetir.');\n  }\n  const r = await resp.json().catch(() => null);\n  if (!resp.ok || !r || typeof r.ok !== 'boolean')\n    throw Error(\n      r?.mensagem ||\n        'Recuperação indisponível ou não confirmada. Procure o responsável pelo cadastro.'\n    );\n  if (!r.ok) throw Error(r.mensagem || 'Operação não confirmada.');\n  return r;\n}";
const source=readFileSync(new URL('../global/js/servico-supabase.js',import.meta.url),'utf8');
const serialize=v=>JSON.stringify(v);
const resultado=async fn=>{try{return {ok:true,valor:await fn()};}catch(e){return {ok:false,erro:e.message,definitivo:e.definitivo};}};
function contexto(code,status,data,fail=false,invalidJson=false){
  const chamadas=[];
  const response={status,ok:status>=200&&status<300,json:async()=>{if(invalidJson)throw Error('JSON inválido');return data;}};
  const ctx=vm.createContext({BASE:base,EDGE_PUBLIC_KEY:chave,api:chave,antigo:jwt,AbortSignal:{timeout:ms=>ms},fetch:async(url,opts)=>{chamadas.push({url,opts});if(fail)throw Error('Rede indisponível');return response;},portalValidarRespostaRenovacao:(_s,d)=>d,contextoValido:d=>d,portalAssinaturaPermissoes:()=> 'mesma',permissions:{}});
  vm.runInContext(code,ctx);
  return {ctx,chamadas};
}
const call=(c,n,...args)=>vm.runInContext(n,c.ctx)(...args);
async function comparar(status,data,fail,invalidJson,anterior,novo){
  const a=contexto(ref,status,data,fail,invalidJson),b=contexto(source,status,data,fail,invalidJson);
  assert.equal(serialize(await novo(b)),serialize(await anterior(a)));
  assert.equal(serialize(b.chamadas),serialize(a.chamadas));
}
test('renovação preserva endpoint, credenciais, prazo e erros definitivos',async()=>{
  for(const status of [200,400,401,403,429,500])for(const fail of [false,true])for(const invalidJson of [false,true]){
    await comparar(status,{ok:true},fail,invalidJson,a=>resultado(()=>call(a,'solicitarRenovacao606',sessao)),b=>resultado(()=>call(b,'portalSolicitarRenovacao',base,chave,sessao)));
  }
});
test('conferência de acesso preserva cabeçalhos, prazo e erros',async()=>{
  for(const status of [200,401,403,429,500])for(const fail of [false,true]){
    await comparar(status,{},fail,false,a=>resultado(()=>call(a,'conferirAcesso606',sessao,{token:jwt})),b=>resultado(async()=>{const r=await call(b,'portalConsultarAcessoRenovado',base,chave,jwt);await r.json();}));
  }
});
test('recuperação preserva operações permitidas, erros e autenticação opcional',async()=>{
  for(const op of ['emitir','solicitar','listar','encerrar','outro'])for(const token of ['',jwt])for(const status of [200,400,401,500])for(const data of [{ok:true},{ok:false,mensagem:'Teste'},null]){
    await comparar(status,data,false,false,a=>resultado(()=>call(a,'chamadaRecuperacao819',op,{teste:1},token)),b=>resultado(()=>call(b,'portalEnviarRecuperacao',base,chave,op,{teste:1},token)));
  }
  await comparar(200,null,true,false,a=>resultado(()=>call(a,'chamadaRecuperacao819','emitir',{},jwt)),b=>resultado(()=>call(b,'portalEnviarRecuperacao',base,chave,'emitir',{},jwt)));
});
test('encerramento remoto conserva escopo local, prazo e tratamento silencioso de rede',async()=>{
  for(const fail of [true,false]){
    const a=contexto(ref,200,{},fail),b=contexto(source,200,{},fail);
    call(a,'encerrarAnterior');
    await call(b,'portalEncerrarSessaoRemota',base,chave,jwt);
    assert.equal(serialize(b.chamadas),serialize(a.chamadas));
  }
});
