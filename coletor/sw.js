// Coletor independente: não armazena tarefas, credenciais ou respostas de API.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request.mode==='navigate'?new Request(e.request,{cache:'no-store'}):e.request));});
