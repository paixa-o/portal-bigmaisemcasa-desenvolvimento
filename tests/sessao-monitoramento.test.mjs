import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('../global/js/politica-sessao.js',import.meta.url),'utf8');
const ref="function verificarSessao606() {\n  clearTimeout(expiryTimer);\n  const s = sessaoDev83;\n  if (!s || !token) return;\n  const now = Date.now(),\n    fim = portalPrazoSessao(s);\n  if (now >= fim) {\n    if (busy || atualizacao6.emCurso || sessaoRenovando606) {\n      agendarSessao606(1000);\n      return;\n    }\n    terminarSessao606(\n      s.atividade + PORTAL_INATIVIDADE_MS <= now\n        ? 'Sessão encerrada por inatividade. Entre novamente.'\n        : 'Sessão expirada. Entre novamente.'\n    );\n    return;\n  }\n  if (document.visibilityState === 'hidden') {\n    agendarSessao606(fim - now);\n    return;\n  }\n  if (busy || atualizacao6.emCurso || sessaoRenovando606) {\n    agendarSessao606(Math.min(1000, fim - now));\n    return;\n  }\n  const restante = fim - now;\n  if (restante <= PORTAL_AVISO_SESSAO_MS) {\n    const modo =\n      !s.refresh && fim === s.expira\n        ? 'legado'\n        : fim === s.inicio + PORTAL_JORNADA_MS\n          ? 'jornada'\n          : 'inativo';\n    // Aviso de jornada não bloqueia a edição enquanto o token ainda é válido.\n    if (modo === 'jornada' && s.expira > now) {\n      $('sessaoAvisoFaixa606').hidden = false;\n      $('sessaoAvisoFaixa606').textContent =\n        'Sua sessão termina em ' +\n        Math.ceil(restante / 60000) +\n        ' min. Salve os dados antes de entrar novamente.';\n    } else {\n      avisoSessao606(modo, fim);\n      agendarSessao606(Math.min(1000, restante));\n      return;\n    }\n  }\n  if (s.refresh && now >= s.renovarEm && now >= sessaoRetry606) {\n    void renovarSessao606();\n    return;\n  }\n  if (s.refresh && s.expira <= now) {\n    avisoSessao606('rede');\n  }\n  const prox = s.refresh ? Math.max(s.renovarEm, sessaoRetry606) : fim;\n  agendarSessao606(\n    Math.max(\n      100,\n      Math.min(\n        fim,\n        restante > PORTAL_AVISO_SESSAO_MS ? fim - PORTAL_AVISO_SESSAO_MS : now + 1000,\n        prox\n      ) - now\n    )\n  );\n}";
const now=1800000000000;
const eq=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const call=(c,n,...args)=>vm.runInContext(n,c)(...args);
test('monitor conserva sequência de efeitos, prazos, avisos e renovação',()=>{
 const a=vm.createContext({}),b=vm.createContext({});
 vm.runInContext(code+'\n'+ref,a);vm.runInContext(code,b);
 for(const refresh of [null,'refresh-ficticio'])for(const inicio of [now-1000,now-12*3600000+120000,now-12*3600000-1])for(const atividade of [now-1000,now-3600000+120000,now-3600000-1])for(const expira of [now-1,now+120000,now+3600000])for(const renovarEm of [now-1,now+120000])for(const busy of [true,false])for(const atualizando of [true,false])for(const renovando of [true,false])for(const visibilidade of ['visible','hidden'])for(const retry of [0,now+30000]){
  const s={refresh,inicio,atividade,expira,renovarEm},la=[],lb=[];
  const effects=log=>({agendar:v=>log.push(['agendar',v]),terminar:v=>log.push(['terminar',v]),aviso:(...v)=>log.push(['aviso',...v]),renovar:()=>log.push(['renovar']),faixa:v=>log.push(['faixa',v])});
  const ea=effects(la),eb=effects(lb);
  Object.assign(a,{clearTimeout:()=>{},expiryTimer:null,sessaoDev83:s,token:'token-ficticio',Date:{now:()=>now},busy,atualizacao6:{emCurso:atualizando},sessaoRenovando606:renovando,document:{visibilityState:visibilidade},sessaoRetry606:retry,agendarSessao606:ea.agendar,terminarSessao606:ea.terminar,avisoSessao606:ea.aviso,renovarSessao606:ea.renovar,$:()=>({set hidden(v){},set textContent(v){ea.faixa(v);}})});
  call(a,'verificarSessao606');
  call(b,'portalMonitorarSessao',s,'token-ficticio',now,{busy,atualizando,renovando,visibilidade,retry},eb);
  eq(lb,la);
 }
});
test('monitor não executa efeitos sem sessão ou token',()=>{
 const b=vm.createContext({});vm.runInContext(code,b);
 call(b,'portalMonitorarSessao',null,'token',now,{},{});
 call(b,'portalMonitorarSessao',{},null,now,{},{});
});
