import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const now = 1800000000000;
const DateFixa = class extends Date { static now(){ return now; } };
const novo = vm.createContext({atob,Date:DateFixa});
const antigo = vm.createContext({atob,Date:DateFixa});
const policy=readFileSync(new URL('../global/js/politica-sessao.js',import.meta.url),'utf8');
vm.runInContext(policy,novo);
vm.runInContext(policy+'\n'+"function lerSessaoDev83() {\n  try {\n    const raw = sessionStorage.getItem(SESSAO_DEV83);\n    if (!raw) return null;\n    const v = JSON.parse(raw),\n      now = Date.now();\n    if (\n      !v ||\n      !portalTokenTemFormatoJwt(v.token) ||\n      typeof v.login !== 'string' ||\n      !/^[a-z0-9][a-z0-9._@-]{0,119}$/.test(v.login) ||\n      !['interno', 'entregador'].includes(v.tipo) ||\n      !Number.isSafeInteger(v.expira) ||\n      v.expira > now + 8 * 60 * 60 * 1000 ||\n      !['home', 'sol', 'ent', 'ac', 'min', 'producao', 'horas', 'coletor'].includes(v.modulo)\n    ) {\n      removerSessaoDev83();\n      return null;\n    }\n    const nova =\n      portalTokenRenovacaoValido(v.refresh) &&\n      Number.isSafeInteger(v.inicio) &&\n      Number.isSafeInteger(v.atividade) &&\n      Number.isSafeInteger(v.renovarEm) &&\n      v.inicio <= v.atividade &&\n      v.atividade <= now &&\n      v.renovarEm <= v.expira;\n    const s = {\n      token: v.token,\n      login: v.login,\n      tipo: v.tipo,\n      expira: v.expira,\n      modulo: v.modulo,\n      producaoAba: portalNormalizarAbaProducao(v.producaoAba),\n      refresh: nova ? v.refresh : null,\n      inicio: nova ? v.inicio : now,\n      atividade: nova ? v.atividade : now,\n      renovarEm: nova ? v.renovarEm : v.expira,\n    };\n    if (portalPrazoSessao(s) <= now) {\n      removerSessaoDev83();\n      return null;\n    }\n    return s;\n  } catch {\n    removerSessaoDev83();\n    return null;\n  }\n}\nfunction guardarModuloDev83(m) {\n  if (!sessaoDev83 || !token) return;\n  sessaoDev83.modulo =\n    m === true\n      ? 'ent'\n      : m === false\n        ? 'sol'\n        : m === 'ac' || m === 'cad'\n          ? 'ac'\n          : ['min', 'producao', 'horas', 'coletor'].includes(m)\n            ? m\n            : 'home';\n  if (m !== 'producao') delete sessaoDev83.producaoAba;\n  salvarSessaoDev83();\n}\nfunction armarExpiracaoDev83() {\n  clearTimeout(expiryTimer);\n  if (!sessaoDev83) return;\n  const s = sessaoDev83,\n    now = Date.now(),\n    fim = portalPrazoSessao(s);\n  const proximo =\n    s.refresh && document.visibilityState !== 'hidden'\n      ? Math.min(\n          s.renovarEm > now ? s.renovarEm : Math.max(now, sessaoRetry606),\n          fim - PORTAL_AVISO_SESSAO_MS\n        )\n      : fim - PORTAL_AVISO_SESSAO_MS;\n  agendarSessao606(Math.max(0, Math.min(proximo, fim) - now));\n}\nfunction renovarAnterior(s,d){\n  if (\n    !d?.ok ||\n    d.login !== s.login ||\n    d.tipo !== s.tipo ||\n    !portalTokenRenovacaoValido(d.refresh_token)\n  )\n    throw Error('Resposta de renovação inválida.');\n  const anterior = portalLerClaimsSemVerificar(s.token),\n    novo = portalLerClaimsSemVerificar(d.access_token);\n  if (\n    !anterior?.sub ||\n    !anterior.session_id ||\n    novo?.sub !== anterior.sub ||\n    novo?.session_id !== anterior.session_id\n  ) {\n    const e = Error('Identidade da sessão divergente. Entre novamente.');\n    e.definitivo = true;\n    throw e;\n  }\n  return portalCalcularDadosToken(d);\n}",antigo);
const call=(ctx,n,...args)=>vm.runInContext(n,ctx)(...args);
const jwt=(claims)=>'e30.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.sig';
const token=jwt({sub:'usuario-ficticio',session_id:'sessao-ficticia',exp:now/1000+3600});
const base={token,login:'teste',tipo:'interno',modulo:'sol',expira:now+3500000,refresh:'refresh-ficticio',inicio:now-3600000,atividade:now-1000,renovarEm:now+3000000};
const aba=m=>['departamentos','mapas'].includes(m)?m:'departamentos';
const equal=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message,definitivo:e.definitivo};}};

test('restauração preserva sessões legadas, prazos, módulos e limpeza de registros inválidos',()=>{
  const variants=[null,{},base,{...base,refresh:null},{...base,refresh:'x'},{...base,expira:now-1,refresh:null},{...base,expira:now-1},{...base,inicio:now-13*3600000},{...base,atividade:now-3600001},{...base,atividade:now+1},{...base,renovarEm:base.expira+1},{...base,expira:now+9*3600000},{...base,login:'INVÁLIDO'},{...base,tipo:'outro'},{...base,modulo:'outro'},{...base,token:'x'},{...base,modulo:'producao',producaoAba:'mapas'}];
  for(const raw of [...variants.map(v=>JSON.stringify(v)),'','{','null']){
    let removidas=0;
    Object.assign(antigo,{sessionStorage:{getItem:()=>raw},SESSAO_DEV83:'teste',portalNormalizarAbaProducao:aba,removerSessaoDev83:()=>removidas++});
    const a=call(antigo,'lerSessaoDev83');
    let b=null,limpar=0;
    if(raw){try{b=call(novo,'portalRestaurarDadosSessao',raw,now,aba);if(!b)limpar++;}catch{limpar++;}}
    equal(b,a);assert.equal(limpar,removidas);
  }
});
test('navegação preserva módulo persistido e tratamento de aba',()=>{
  for(const m of [true,false,'ac','cad','min','producao','horas','coletor','home','outro',null]){
    const s={...base,producaoAba:'mapas'};
    Object.assign(antigo,{sessaoDev83:s,token,salvarSessaoDev83:()=>{}});
    call(antigo,'guardarModuloDev83',m);
    equal(call(novo,'portalModuloSessao',m),s.modulo);
  }
});
test('agendamento preserva prazo, visibilidade e espera da nova tentativa',()=>{
  for(const s of [base,{...base,refresh:null},{...base,renovarEm:now-1},{...base,atividade:now-3590000},{...base,expira:now-1,refresh:null}])for(const visibilityState of ['visible','hidden'])for(const retry of [0,now+30000]){
    let interval;
    Object.assign(antigo,{sessaoDev83:s,document:{visibilityState},sessaoRetry606:retry,expiryTimer:null,clearTimeout:()=>{},agendarSessao606:v=>interval=v});
    call(antigo,'armarExpiracaoDev83');
    equal(call(novo,'portalIntervaloAvisoSessao',s,now,visibilityState,retry),interval);
  }
});
test('renovação preserva identidade, rotação e erros definitivos',()=>{
  const valid={ok:true,login:base.login,tipo:base.tipo,refresh_token:'refresh-novo-ficticio',access_token:token,expires_in:3600};
  for(const d of [null,{},valid,{...valid,ok:false},{...valid,login:'outro'},{...valid,tipo:'entregador'},{...valid,refresh_token:'x'},{...valid,access_token:jwt({sub:'outro',session_id:'sessao-ficticia'})},{...valid,access_token:jwt({sub:'usuario-ficticio',session_id:'outra'})},{...valid,expires_in:0}]){
    equal(resultado(()=>call(novo,'portalValidarRespostaRenovacao',base,d)),resultado(()=>call(antigo,'renovarAnterior',base,d)));
  }
});

test('colaboradores e agenda mantêm o módulo sem alterar a política de prazos',()=>{
  for(const m of ['colaboradores','agenda']) {
    assert.equal(call(novo,'portalModuloSessao',m),m);
    assert.equal(call(novo,'portalRestaurarDadosSessao',JSON.stringify({...base,modulo:m}),now,aba).modulo,m);
  }
  const s=call(novo,'portalRestaurarDadosSessao',JSON.stringify({...base,modulo:'coletor',coletorDesignacao:'42'}),now,aba);
  assert.equal(s.coletorDesignacao,'42');
});

test('estado de navegação exclui rascunhos, dados de pessoas e chaves de outros módulos',()=>{
  const v={aba:'agenda',loja:'loja-9',inicio:'2026-12-01',fim:'2026-12-31',categoria:'todos',dia:'2026-12-11',senha:'x',busca:'nome',pedido:'123'};
  const s=call(novo,'portalRestaurarDadosSessao',JSON.stringify({...base,modulo:'agenda',navegacao:v}),now,aba);
  equal(s.navegacao,{inicio:v.inicio,fim:v.fim,loja:v.loja,categoria:v.categoria,dia:v.dia});
  assert.equal(call(novo,'portalNormalizarNavegacao','home',v),null);
});

test('navegação secundária guarda referências e horários, não conteúdo de ficha',()=>{
 const f=call(novo,'portalNormalizarNavegacao','colaboradores',{fichaId:'42',fichaAba:'resumo',nome:'teste',cpf:'000',agendaInicio:'2026-12-01'});
 equal(f,{fichaId:'42',fichaAba:'resumo',agendaInicio:'2026-12-01'});
 equal(call(novo,'portalNormalizarNavegacao','horas',{entrada:'07:00',intervalo:'90',nome:'teste'}),{entrada:'07:00',intervalo:'90'});
});
