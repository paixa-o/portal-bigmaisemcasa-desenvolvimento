// Simulação da ativação PWA, sem rede, dados reais ou alteração de sessão.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const root=require('node:path').resolve(__dirname,'..');
const codigo=fs.readFileSync(root+'/global/js/pwa.js','utf8');
const sw=fs.readFileSync(root+'/sw.js','utf8');
class E {
  constructor(tag=''){this.tag=tag;this.children=[];this.listeners=new Map();}
  addEventListener(k,f){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(f);}
  removeEventListener(k,f){this.listeners.get(k)?.delete(f);}
  fire(k){for(const f of [...(this.listeners.get(k)||[])])f();}
  append(...xs){this.children.push(...xs);}
  appendChild(x){this.append(x);}
  setAttribute(){}
  querySelector(tag){return this.children.find(c=>c.tag===tag);}
  find(id){return this.id===id?this:this.children.map(c=>c.find(id)).find(Boolean);}
}
const tick=()=>new Promise(r=>setImmediate(r));
async function setup({waiting=true,controlled=true,throws=false}={}){
  const scope='https://example.invalid/dev/';
  const old=new E();Object.assign(old,{state:'activated',scriptURL:scope+'sw.js'});
  const worker=new E();let messages=0;Object.assign(worker,{state:'installed',scriptURL:scope+'sw.js',postMessage(p){assert.equal(p.tipo,'ATIVAR_NOVA_VERSAO');messages++;if(throws)throw Error('post falhou');}});
  const reg=new E();Object.assign(reg,{active:old,waiting:waiting?worker:null,installing:null,scope,update:async()=>{}});
  const serviceWorker=new E();Object.assign(serviceWorker,{controller:controlled?old:null,register:async()=>reg,getRegistrations:async()=>[reg]});
  const document=new E();Object.assign(document,{body:new E('body'),readyState:'complete',currentScript:{src:scope+'global/js/pwa.js'},createElement:t=>new E(t),getElementById:id=>document.body.find(id)});
  let reloads=0, seq=0;const timers=new Map();
  const ctx={document,navigator:{serviceWorker},window:{isSecureContext:true,location:{reload(){reloads++;}}},URL,console:{warn(){}},setInterval(){},setTimeout(f,ms){assert.equal(ms,12000);timers.set(++seq,f);return seq;},clearTimeout(id){timers.delete(id);}};
  vm.runInNewContext(codigo,ctx);await tick();
  const btn=()=>document.getElementById('btn-aplicar-atualizacao');
  const expire=()=>{for(const [id,f] of [...timers]){timers.delete(id);f();}};
  return {worker,reg,serviceWorker,btn,expire,timers,old,reloads:()=>reloads,messages:()=>messages,activate({claim=true,event=true}={}){reg.waiting=null;reg.active=worker;worker.state='activated';if(claim)serviceWorker.controller=worker;worker.fire('statechange');if(event)serviceWorker.fire('controllerchange');}};
}
let n=0;async function t(name,f){await f();n++;console.log('OK '+name);}
(async()=>{
  await t('Atualização explícita recarrega uma vez e encerra timer',async()=>{const a=await setup();a.btn().onclick();assert.equal(a.btn().disabled,true);a.activate();a.expire();assert.equal(a.reloads(),1);assert.equal(a.timers.size,0);});
  await t('Ativação sem controllerchange também conclui',async()=>{const a=await setup();a.btn().onclick();a.activate({event:false});assert.equal(a.reloads(),1);});
  await t('Ativação sem controle oferece recarga manual',async()=>{const a=await setup();a.btn().onclick();a.activate({claim:false,event:false});assert.equal(a.reloads(),0);assert.equal(a.btn().disabled,false);assert.equal(a.btn().textContent,'Recarregar');a.btn().onclick();assert.equal(a.reloads(),1);});
  await t('Timeout desbloqueia botão e permite repetir sem recarga automática',async()=>{const a=await setup();a.btn().onclick();a.expire();assert.equal(a.reloads(),0);assert.equal(a.btn().disabled,false);assert.equal(a.btn().textContent,'Tentar novamente');a.btn().onclick();assert.equal(a.messages(),2);a.activate();assert.equal(a.reloads(),1);});
  await t('Timeout com controlador já trocado conclui mesmo sem eventos',async()=>{const a=await setup();a.btn().onclick();a.serviceWorker.controller=a.worker;a.expire();assert.equal(a.reloads(),1);});
  await t('Timeout sem worker aguardando oferece recarga e não repete envio',async()=>{const a=await setup();a.btn().onclick();a.reg.waiting=null;a.expire();assert.equal(a.btn().textContent,'Recarregar');assert.equal(a.messages(),1);});
  await t('Falha no postMessage não deixa botão preso',async()=>{const a=await setup({throws:true});a.btn().onclick();assert.equal(a.btn().disabled,false);assert.equal(a.timers.size,0);assert.equal(a.reloads(),0);});
  await t('Worker redundante desbloqueia atualização',async()=>{const a=await setup();a.btn().onclick();a.reg.waiting=null;a.worker.state='redundant';a.worker.fire('statechange');assert.equal(a.btn().disabled,false);assert.equal(a.timers.size,0);});
  await t('Outra aba atualizada não força recarga',async()=>{const a=await setup();a.activate();assert.equal(a.reloads(),0);assert.equal(a.btn().textContent,'Recarregar');});
  await t('Primeira instalação não recarrega nem exibe banner',async()=>{const a=await setup({waiting:false,controlled:false});a.activate();assert.equal(a.reloads(),0);assert.equal(a.btn(),undefined);});
  await t('Evento de outro controlador não conclui tentativa pendente',async()=>{const a=await setup();a.btn().onclick();a.serviceWorker.controller=new E();a.serviceWorker.fire('controllerchange');assert.equal(a.reloads(),0);a.activate();assert.equal(a.reloads(),1);});
  await t('Erro na limpeza de cache não impede clients.claim',async()=>{const listeners={};let claimed=0;const self={registration:{scope:'https://example.invalid/dev/'},addEventListener:(k,f)=>{listeners[k]=f;},clients:{claim:async()=>{claimed++;}}};vm.runInNewContext(sw,{self,URL,caches:{keys:async()=>{throw Error('cache indisponível');}},console:{warn(){}}});let pending;listeners.activate({waitUntil:p=>{pending=p;}});await pending;assert.equal(claimed,1);});
  console.log(`ATUALIZAÇÃO PWA DEV: ${n} testes aprovados; sem rede.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
