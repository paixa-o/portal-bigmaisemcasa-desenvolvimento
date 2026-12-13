import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../global/js/novidades-portal.js',import.meta.url),'utf8');
const ctx=vm.createContext({});
vm.runInContext(src,ctx);
const criar=vm.runInContext('portalCriarNovidades',ctx);
const comunicado=vm.runInContext('PORTAL_COMUNICADO_ATUAL',ctx);
const ambiente='https://teste.supabase.co', a='00000000-0000-4000-8000-000000000001', b='00000000-0000-4000-8000-000000000002';
function elemento(){return {open:false,hidden:true,textContent:'',children:[],events:{},
 addEventListener(k,f){this.events[k]=f;},append(...x){this.children.push(...x);},
 replaceChildren(...x){this.children=x;},showModal(){this.open=true;},close(){this.open=false;}};}
function preparar({id=a,storage=new Map(),edicao=comunicado,erro=false}={}){
 let uid=id;const els=new Map();const doc={createElement:elemento,getElementById(k){if(!els.has(k))els.set(k,elemento());return els.get(k);}};
 const m=criar({ambiente,identidade:()=>uid,obterStorage:()=>{if(erro)throw Error('indisponível');return {getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};},doc,comunicado:edicao});
 return {m,storage,doc,setUid:v=>uid=v,click:k=>doc.getElementById(k).events.click(),dialog:doc.getElementById('novidadesPortalDialog')};
}
test('primeiro acesso, ler depois, confirmação e consulta manual',()=>{
 const s=preparar();assert.equal(s.m.abrir(),true);s.click('novidadesPortalDepois');assert.equal(s.storage.size,0);
 assert.equal(s.m.abrir(),true);s.click('novidadesPortalEntendi');assert.equal(s.storage.size,1);
 assert.equal(s.m.abrir(),false);s.click('novidadesPortalAbrir');assert.equal(s.dialog.open,true);
 s.m.limpar();assert.equal(s.dialog.open,false);assert.equal(s.doc.getElementById('novidadesPortalAbrir').hidden,true);
 assert.equal(preparar({storage:s.storage}).m.abrir(),false);
});
test('contas e comunicados distintos não compartilham leitura',()=>{
 const s=preparar();s.m.abrir();s.click('novidadesPortalEntendi');s.setUid(b);
 assert.equal(s.m.abrir(),true);s.m.limpar();s.setUid(null);assert.equal(s.m.abrir(),false);
 assert.equal(preparar({storage:s.storage,edicao:{...comunicado,id:'nova-versao'}}).m.abrir(),true);
});
test('armazenamento bloqueado não impede acesso nem confirmação na página',()=>{
 const s=preparar({erro:true});assert.equal(s.m.abrir(),true);s.click('novidadesPortalEntendi');
 assert.equal(s.m.abrir(),false);
});
test('comunicado e integração permanecem presentes na publicação',()=>{
 assert.ok(comunicado.blocos.length>=8);
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 assert.ok(html.indexOf('global/js/novidades-portal.js')<html.indexOf('global/js/portal-supabase.js'));
 const ctrl=readFileSync(new URL('../global/js/portal-supabase.js',import.meta.url),'utf8');
 assert.equal((ctrl.match(/if \(token && sessaoDev83\) novidadesPortal\.abrir\(\);/g)||[]).length,2);
 assert.match(ctrl,/function clearSession\(\) \{\s*novidadesPortal\.limpar\(\)/);
});

test('perfil próprio mantém limpeza de sessão e ações do cabeçalho legíveis',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const ctrl=readFileSync(new URL('../global/js/portal-supabase.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../global/css/conforto-visual.css',import.meta.url),'utf8');
 assert.match(html,/id="meuPerfilAbrir"/);
 assert.match(ctrl,/function clearSession\(\) \{\s*novidadesPortal\.limpar\(\);\s*limparMeuPerfil\(\);/);
 assert.match(css,/#novidadesPortalAbrir, #verificarVersao6, #meuPerfilAbrir\) \{[\s\S]*?color: var\(--conforto-texto\)/);
});
