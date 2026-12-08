import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source=readFileSync(new URL('../global/js/eventos-atualizacao.js',import.meta.url),'utf8');
const ref="function encerrarEventos7() {\n  const e = eventos7;\n  clearTimeout(e.heartbeat);\n  clearTimeout(e.reconectar);\n  clearTimeout(e.debounce);\n  const ws = e.socket;\n  e.socket = null;\n  e.sessao = null;\n  e.pronto = false;\n  e.join = null;\n  e.heartbeatRef = null;\n  e.pendentes.clear();\n  e.tentativas = 0;\n  if (ws)\n    try {\n      ws.close(1000, 'sessao encerrada');\n    } catch {}\n}\nfunction conectarEventos7() {\n  const e = eventos7;\n  if (e.sessao !== token) {\n    encerrarEventos7();\n    e.sessao = token;\n  }\n  const uid = portalLerUidEventos(token);\n  if (!uid || !token || !window.WebSocket || e.socket || e.reconectar || navigator.onLine === false)\n    return;\n  const sessao = token,\n    topico = 'realtime:bigmais-r7:' + uid;\n  let ws;\n  try {\n    const url = new URL(BASE.replace(/^https:/, 'wss:') + '/realtime/v1/websocket');\n    url.searchParams.set('apikey', EDGE_PUBLIC_KEY);\n    url.searchParams.set('vsn', '1.0.0');\n    ws = new WebSocket(url.href);\n  } catch {\n    return;\n  }\n  e.socket = ws;\n  e.pronto = false;\n  const atual = () => e.socket === ws && token === sessao;\n  const enviar = (topic, event, payload) => {\n    if (!atual() || ws.readyState !== 1) return null;\n    const ref = String(++e.ref);\n    ws.send(JSON.stringify({ topic, event, payload, ref }));\n    return ref;\n  };\n  const manterConexao = () => {\n    clearTimeout(e.heartbeat);\n    e.heartbeat = setTimeout(() => {\n      if (!atual()) return;\n      if (e.heartbeatRef !== null) {\n        ws.close(4000, 'heartbeat sem resposta');\n        return;\n      }\n      e.heartbeatRef = enviar('phoenix', 'heartbeat', {});\n      manterConexao();\n    }, 25000);\n  };\n  ws.onopen = () => {\n    if (!atual()) return;\n    e.join = enviar(topico, 'phx_join', {\n      config: {\n        broadcast: { ack: false, self: false },\n        presence: { key: '' },\n        postgres_changes: [],\n        private: true,\n      },\n      access_token: sessao,\n    });\n    manterConexao();\n  };\n  ws.onmessage = (ev) => {\n    if (!atual()) return;\n    let d;\n    try {\n      d = JSON.parse(ev.data);\n    } catch {\n      return;\n    }\n    if (d.event === 'phx_reply' && d.topic === 'phoenix' && d.ref === e.heartbeatRef) {\n      e.heartbeatRef = null;\n      return;\n    }\n    if (d.topic !== topico) return;\n    if (d.event === 'phx_reply' && d.ref === e.join) {\n      if (d.payload?.status === 'ok') {\n        e.pronto = true;\n        e.tentativas = 0;\n      } else ws.close(4001, 'canal indisponivel');\n      return;\n    }\n    if (d.event === 'phx_error' || d.event === 'phx_close') {\n      ws.close(4002, 'canal encerrado');\n      return;\n    }\n    if (e.pronto && d.event === 'broadcast' && d.payload?.event === 'dados_alterados')\n      sinalDados7(d.payload.payload?.modulo);\n  };\n  ws.onerror = () => {\n    if (atual())\n      try {\n        ws.close();\n      } catch {}\n  };\n  ws.onclose = () => {\n    if (!atual()) return;\n    clearTimeout(e.heartbeat);\n    e.heartbeatRef = null;\n    e.socket = null;\n    e.pronto = false;\n    e.join = null;\n    // Reconexão do canal, não consulta de dados. Limita tentativas até ação do usuário ou reconexão da rede.\n    if (++e.tentativas <= 3 && navigator.onLine !== false) {\n      e.reconectar = setTimeout(\n        () => {\n          e.reconectar = null;\n          conectarEventos7();\n        },\n        Math.min(30000, 1000 * 2 ** e.tentativas)\n      );\n    }\n  };\n}\nfunction bloqueioAtualizacao6(m, auto) {\n  if (!m || busy || atualizacao6.emCurso || document.body.hasAttribute('data-inicializando'))\n    return 'Há uma operação em andamento.';\n  if (\n    document.querySelector('dialog[open]:not(.inline57)') ||\n    document.querySelector('details[open]') ||\n    (m === 'ent' && (entEditor?.uncertain || entEditor?.original))\n  )\n    return 'Conclua a edição ou feche a janela antes de atualizar.';\n  if (auto && m === 'ent' && entEditor?.rascunhoAtualizacao6)\n    return 'Atualização automática adiada.';\n  if (\n    auto &&\n    (document.visibilityState !== 'visible' ||\n      navigator.onLine === false ||\n      document.activeElement?.matches('input,select,textarea,[contenteditable=true]'))\n  )\n    return 'Atualização automática adiada.';\n  if (\n    (m === 'sol' && filtrosPendentes59()) ||\n    (m === 'ent' && filtrosEntregaPendentes6()) ||\n    (m === 'min' &&\n      minFilters &&\n      !portalFiltrosIguais(\n        { p_inicio: $('minInicio').value, p_fim: $('minFim').value },\n        minFilters,\n        ['p_inicio', 'p_fim']\n      ))\n  )\n    return 'Há filtros pendentes. Clique em Buscar ou Consultar para aplicar.';\n  return '';\n}";
const eq=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const call=(c,n,...args)=>vm.runInContext(n,c)(...args);
function ambiente(novo){
  const log=[],timers=new Map(),sockets=[];
  let seq=0;
  const e={socket:null,sessao:null,heartbeat:null,reconectar:null,debounce:null,pendentes:new Set(),tentativas:0,ref:0,join:null,heartbeatRef:null,pronto:false};
  class Socket {
    constructor(url){this.readyState=1;sockets.push(this);log.push(['socket',url]);}
    send(msg){log.push(['send',JSON.parse(msg)]);}
    close(...args){log.push(['close',...args]);this.readyState=3;this.onclose?.();}
  }
  const c=vm.createContext({eventos7:e,token:'token-ficticio',BASE:'https://example.invalid',EDGE_PUBLIC_KEY:'publica-ficticia',URL,WebSocket:Socket,window:{WebSocket:Socket},navigator:{onLine:true},portalLerUidEventos:t=>t?'usuario-ficticio':null,sinalDados7:m=>log.push(['modulo',m]),setTimeout:(f,ms)=>{timers.set(++seq,f);log.push(['timer',seq,ms]);return seq;},clearTimeout:id=>{timers.delete(id);log.push(['clear',id]);}});
  vm.runInContext(novo?source:ref,c);
  const encerrar=()=>novo?call(c,'portalEncerrarEventos',e):call(c,'encerrarEventos7');
  const conectar=()=>novo?call(c,'portalConectarEventos',e,()=>c.token,c.BASE,c.EDGE_PUBLIC_KEY,encerrar,conectar,c.sinalDados7):call(c,'conectarEventos7');
  return {c,e,log,sockets,timers,encerrar,conectar};
}
const snapshot=a=>({log:a.log,estado:{...a.e,socket:a.e.socket?true:null,pendentes:[...a.e.pendentes]}});
const mensagem=(ws,ev)=>ws.onmessage({data:JSON.stringify(ev)});
const topic='realtime:bigmais-r7:usuario-ficticio';
test('canal privado mantém handshake, filtros de tópico, heartbeat e encerramento',()=>{
  const a=ambiente(false),b=ambiente(true);
  for(const x of [a,b]){
    x.conectar();const ws=x.sockets[0];ws.onopen();
    ws.onmessage({data:'JSON inválido'});
    mensagem(ws,{topic:'outro',event:'broadcast',payload:{event:'dados_alterados',payload:{modulo:'ent'}}});
    mensagem(ws,{topic,event:'phx_reply',ref:x.e.join,payload:{status:'ok'}});
    mensagem(ws,{topic,event:'broadcast',payload:{event:'dados_alterados',payload:{modulo:'ent'}}});
    x.timers.get(x.e.heartbeat)();
    mensagem(ws,{topic:'phoenix',event:'phx_reply',ref:x.e.heartbeatRef});
    x.timers.get(x.e.heartbeat)();
    x.encerrar();
    mensagem(ws,{topic,event:'broadcast',payload:{event:'dados_alterados',payload:{modulo:'sol'}}});
  }
  eq(snapshot(b),snapshot(a));
});
test('reconexão conserva limite, atrasos e sessão atual',()=>{
  const a=ambiente(false),b=ambiente(true);
  for(const x of [a,b]){
    x.conectar();
    for(let i=0;i<4;i++){
      const ws=x.sockets.at(-1);ws.close();
      if(x.e.reconectar)x.timers.get(x.e.reconectar)?.();
    }
    x.c.token='nova-sessao-ficticia';x.conectar();
    x.c.navigator.onLine=false;x.sockets.at(-1).close();
    x.encerrar();
  }
  eq(snapshot(b),snapshot(a));
});
test('bloqueio protege operações, edição, visibilidade e filtros pendentes',()=>{
  const a=vm.createContext({}),b=vm.createContext({});
  vm.runInContext(ref,a);vm.runInContext(source,b);
  for(const m of [null,'ent','sol','min','ac'])for(const auto of [true,false])for(const flag of ['nenhum','busy','emCurso','inicializando','dialog','details','uncertain','original','rascunho','hidden','offline','focus','filtroSol','filtroEnt','filtroMin']){
    const editor={uncertain:flag==='uncertain',original:flag==='original',rascunhoAtualizacao6:flag==='rascunho'};
    const obter=()=>({value:'2026-01-01'});
    const doc={body:{hasAttribute:()=>flag==='inicializando'},querySelector:s=>flag==='dialog'&&s.startsWith('dialog')||flag==='details'&&s.startsWith('details'),visibilityState:flag==='hidden'?'hidden':'visible',activeElement:{matches:()=>flag==='focus'}};
    const filtrosMin={p_inicio:'2026-01-01',p_fim:'2026-01-01'},filtrosSolicitacoes=()=>flag==='filtroSol',filtrosEntregas=()=>flag==='filtroEnt';
    const shared={document:doc,navigator:{onLine:flag!=='offline'},portalFiltrosIguais:()=>flag!=='filtroMin'};
    Object.assign(a,shared,{busy:flag==='busy',atualizacao6:{emCurso:flag==='emCurso'},entEditor:editor,filtrosPendentes59:filtrosSolicitacoes,filtrosEntregaPendentes6:filtrosEntregas,minFilters:filtrosMin,$:obter});
    Object.assign(b,shared);
    eq(call(b,'portalBloqueioAtualizacao',m,auto,{busy:flag==='busy',emCurso:flag==='emCurso',editor,filtrosSolicitacoes,filtrosEntregas,filtrosMin,obter}),call(a,'bloqueioAtualizacao6',m,auto));
  }
});
