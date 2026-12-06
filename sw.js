// Development-only service worker. Never caches requests to Supabase or data.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;e.respondWith(fetch(e.request));});
self.addEventListener('message',e=>{if(e.data?.tipo==='ATIVAR_NOVA_VERSAO')self.skipWaiting();});
