// 10.10A — verifica o isolamento legado e o transporte de autenticação, sem rede.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const dirs=['admin','entregas','global','home','horas','login','producao','solicitacoes'];
function walk(p){return fs.readdirSync(path.join(root,p),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);}
const files=['index.html','home.html','sw.js',...dirs.flatMap(walk)].filter(f=>/\.(js|html)$/.test(f));
const scripts=files.filter(f=>f.endsWith('.js')),source=scripts.map(read).join('\n');
const keys=['bigmais_sessao_usuario_v1','bigmais_perfis_sistema_v1','bigmais_perfis_excluidos_v1','portal_bigmais_usuarios_admin_v1','portal_bigmais_lojas_admin_v1','portal_bigmais_entregadores_v1','portal_bigmais_lancamentos_entregas_v1','contador_estorno','contador_devolucao','contador_troca','bigmais_devs_elegiveis_estorno_v1'];
const old=keys[0],dev='bigmais-dev:'+old,auth='bigmais-dev:auth-token-v1';
const initial=JSON.stringify({id:'fake',nome:'Fictício',cargo:'Admin'});
function storage(){const m=new Map([[old,initial],[dev,initial]]);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};}
const localStorage=storage(),sessionStorage=storage(),requests=[];let reply={sucesso:true};let fail=false;
const ctx=vm.createContext({localStorage,sessionStorage,TextEncoder,AbortController,setTimeout,clearTimeout,window:{location:{href:'',replace(u){this.href=u;}}},fetch:async(u,o)=>{requests.push({u,o});if(fail)throw Error('simulação');return {ok:true,headers:{get:()=> 'application/json; charset=utf-8'},json:async()=>reply};}});
for(const f of ['global/js/config.js','global/js/api.js','global/js/sessao.js','global/js/auth-dev.js'])vm.runInContext(read(f),ctx,{filename:f});
const run=s=>vm.runInContext(s,ctx),token='a'.repeat(64),expiraEm=new Date(Date.now()+60000).toISOString();let n=0;
function t(nome,fn){fn();n++;console.log(nome+' | OK');}async function a(nome,fn){await fn();n++;console.log(nome+' | OK');}
(async()=>{
 t('Chaves exclusivas; cache administrativo antigo removido',()=>{for(const k of keys){const removed=['portal_bigmais_usuarios_admin_v1','portal_bigmais_lojas_admin_v1'].includes(k);assert.equal(source.includes('"bigmais-dev:'+k+'"'),!removed,k);assert.ok(!source.includes('"'+k+'"'),k);}});
 t('Única URL Apps Script é DEV',()=>{const u=run('DEV_AUTH_URL');assert.match(u,/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/);for(const f of files){for(const m of read(f).matchAll(/https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec/g))assert.equal(m[0],u);}});
 t('Transporte legado permanece fechado',()=>{assert.equal(run('API_DEV_LIBERADA'),false);assert.equal(run('URL_API_PLANILHA'),'');assert.equal(run('USUARIOS_PREDEFINIDOS.length'),0);assert.equal(run('exigirAutenticacao()'),null);});
 await a('GET e POST antigos negados',async()=>{await assert.rejects(run('portalApiGet("acao=listarUsuarios")'));await assert.rejects(run('portalApiPost({acao:"criar"})'));assert.equal(requests.length,0);});
 await a('Rota de negócio negada no novo transporte',async()=>{await assert.rejects(run('devAuthPost({acao:"salvarUsuarioAdmin"})'));assert.equal(requests.length,0);});
 t('Páginas de negócio continuam com CSP bloqueada',()=>{for(const f of files.filter(f=>f.endsWith('.html')&&read(f).trim()&&!['index.html','home.html','admin/usuarios.html'].includes(f)))assert.ok(read(f).includes('content="connect-src \'none\'"'),f);});
 t('Autenticação nova só carregada em login, home e admin',()=>{for(const f of files.filter(f=>f.endsWith('.html')))assert.equal(/src="(?:\.\.\/)?global\/js\/auth-dev\.js"/.test(read(f)),['index.html','home.html','admin/usuarios.html'].includes(f),f);});
 t('Sessão antiga não é aceita',()=>assert.equal(run('devAuthLer()'),null));
 t('Token somente na aba, sem dados pessoais',()=>{run(`devAuthGuardar(${JSON.stringify({token,expiraEm,usuario:{nome:'privado'}})})`);assert.equal(localStorage.getItem(auth),null);assert.deepEqual(JSON.parse(sessionStorage.getItem(auth)),{token,expiraEm});assert.equal(sessionStorage.getItem(old),initial);assert.equal(run('obterSessaoAtual()'),null);});
 t('Senha tem mínimo e máximo',()=>{assert.equal(run('devAuthSenhaValida("123")'),false);assert.equal(run('devAuthSenhaValida("a".repeat(15))'),true);assert.equal(run('devAuthSenhaValida("á".repeat(129))'),false);});
 await a('Consulta usa token em POST, nunca URL ou cookies',async()=>{reply={sucesso:true,usuario:{nome:'Teste'},permissoes:{admin:true},lojasAutorizadas:[]};assert.equal((await run('devAuthConsultar()')).usuario.nome,'Teste');const {u,o}=requests.at(-1);assert.equal(u,run('DEV_AUTH_URL'));assert.equal(o.method,'POST');assert.equal(o.credentials,'omit');assert.equal(o.cache,'no-store');assert.equal(o.referrerPolicy,'no-referrer');assert.equal(o.headers['Content-Type'],'text/plain;charset=utf-8');assert.deepEqual(JSON.parse(o.body),{acao:'sessaoAtual',token});});
 await a('Sessão negada limpa apenas token DEV',async()=>{reply={sucesso:false};assert.equal(await run('devAuthConsultar()'),null);assert.equal(sessionStorage.getItem(auth),null);assert.equal(sessionStorage.getItem(old),initial);});
 await a('Logout envia token e limpa localmente',async()=>{run(`devAuthGuardar(${JSON.stringify({token,expiraEm})})`);reply={sucesso:true};assert.equal(await run('devAuthSair()'),true);assert.equal(sessionStorage.getItem(auth),null);assert.deepEqual(JSON.parse(requests.at(-1).o.body),{acao:'logout',token});assert.equal(localStorage.getItem(old),initial);});
 await a('Falha de rede no logout não finge revogação',async()=>{run(`devAuthGuardar(${JSON.stringify({token,expiraEm})})`);fail=true;assert.equal(await run('devAuthSair()'),false);assert.equal(sessionStorage.getItem(auth),null);fail=false;});
 t('Sessão expirada descartada',()=>{sessionStorage.setItem(auth,JSON.stringify({token,expiraEm:'2000-01-01T00:00:00Z'}));assert.equal(run('devAuthLer()'),null);assert.equal(sessionStorage.getItem(auth),null);});
 t('Home libera apenas link admin e não usa innerHTML',()=>{const s=read('home/home.js');assert.ok(!s.includes('innerHTML'));assert.ok(!/href\s*=\s*["'](?:entregas|solicitacoes|producao)/.test(s));});
 t('Cache versionado e novo script incluído',()=>{assert.ok(read('sw.js').includes('const CACHE_NAME = "portal-bigmais-dev-'+run('VERSAO_PORTAL')+'";'));assert.ok(read('sw.js').includes('"./global/js/auth-dev.js"'));});
 t('Admin possui CSP restrita e não usa renderização HTML dinâmica',()=>{assert.ok(read('admin/usuarios.html').includes("script-src 'self'"));const j=read('admin/admin.js');assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage/.test(j));assert.ok(j.includes('sess.permissoes.admin!==true'));});
 await a('Consulta administrativa usa POST com token',async()=>{reply={sucesso:true,usuarios:[],lojas:[],perfis:[]};assert.equal((await run(`devAuthPost({acao:"listarUsuarios",token:"${token}"})`)).sucesso,true);assert.deepEqual(JSON.parse(requests.at(-1).o.body),{acao:'listarUsuarios',token});});
 await a('Emissão de código usa POST sem persistir resposta',async()=>{reply={sucesso:true,codigo:'b'.repeat(64)};const before=sessionStorage.getItem(auth);const d=await run(`devAuthPost({acao:"emitirCodigoAcesso",token:"${token}",usuarioId:"dev.primeiro.acesso",finalidade:"primeiro-acesso"})`);assert.equal(d.codigo,'b'.repeat(64));assert.equal(sessionStorage.getItem(auth),before);});
 console.log(`ISOLAMENTO E LOGIN DEV: ${n} testes aprovados; sem rede real.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
