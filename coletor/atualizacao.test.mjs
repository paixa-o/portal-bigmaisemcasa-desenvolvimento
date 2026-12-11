import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('service worker aguarda fechamento de clientes e entrega HTML da versão ativa',async()=>{
 const handlers={},scope='https://example.invalid/portal/coletor/',pagina={versao:'antiga'},urls=[];let instalou=false,rede=0;
 const cache={addAll:async a=>{urls.push(...a);instalou=true;},match:async u=>String(u).endsWith('/index.html')?pagina:null};
 const self={registration:{scope},location:{origin:new URL(scope).origin},addEventListener:(k,f)=>handlers[k]=f,clients:{claim:async()=>{}},skipWaiting:()=>{throw Error('ativação forçada');}};
 vm.runInNewContext(read('./sw.js'),{self,URL,caches:{open:async()=>cache,keys:async()=>[],delete:async()=>{}},fetch:async()=>{rede++;return {};}});
 let p;handlers.install({waitUntil:v=>p=v});await p;assert.ok(instalou);assert.ok(urls.includes('./app.mjs?v=38-atualizacao-segura'));
 handlers.fetch({request:{method:'GET',mode:'navigate',url:scope},respondWith:v=>p=v});assert.equal(await p,pagina);assert.equal(rede,0);
 let chamou=false;handlers.fetch({request:{method:'POST',mode:'cors',url:scope},respondWith:()=>chamou=true});assert.equal(chamou,false);
 const src=read('./app.mjs');assert.doesNotMatch(src,/\.skipWaiting\(|location\.reload\(|postMessage\(['"]SKIP_WAITING/);assert.match(src,/offline\?\.pendentes\(\)/);assert.match(src,/sessao\?\.designacao/);
});
