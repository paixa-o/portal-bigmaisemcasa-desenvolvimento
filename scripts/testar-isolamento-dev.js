// Testes locais exclusivos da versão intermediária 10.9 (não acessam rede).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const keys = ['bigmais_sessao_usuario_v1','bigmais_perfis_sistema_v1','bigmais_perfis_excluidos_v1','portal_bigmais_usuarios_admin_v1','portal_bigmais_lojas_admin_v1','portal_bigmais_entregadores_v1','portal_bigmais_lancamentos_entregas_v1','contador_estorno','contador_devolucao','contador_troca','bigmais_devs_elegiveis_estorno_v1'];
const publicDirs = ['admin','entregas','global','home','horas','login','producao','solicitacoes'];
function walk(dir) {
  return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(path.join(dir,e.name)) : [path.join(dir,e.name)]);
}
const files = ['index.html','home.html','sw.js',...publicDirs.flatMap(walk)].filter(f=>/\.(js|html)$/.test(f));
const scripts = files.filter(f=>f.endsWith('.js'));
const source = scripts.map(read).join('\n');
let n = 0;
function test(label, fn) { fn(); n++; console.log(label+' | OK'); }
const sessionOld = JSON.stringify({id:'producao-ficticia',nome:'Teste',cargo:'Admin'});
const sessionNew = JSON.stringify({id:'dev-ficticio',nome:'Teste',cargo:'Admin'});
const old = keys[0], dev = 'bigmais-dev:'+old;
function storage(){ const m = new Map([[old,sessionOld],[dev,sessionNew]]); return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}; }
const localStorage=storage(),sessionStorage=storage(); let requests=0;
const ctx=vm.createContext({localStorage,sessionStorage,window:{location:{href:'',replace(url){this.href=url;}}},fetch(){requests++;throw Error('Rede proibida no teste');}});
for(const f of ['global/js/config.js','global/js/api.js','global/js/sessao.js']) vm.runInContext(read(f),ctx,{filename:f});
const run=s=>vm.runInContext(s,ctx);
(async()=>{
  test('11 chaves exclusivas e ausência das chaves legadas literais',()=>{for(const k of keys){assert.ok(source.includes('"bigmais-dev:'+k+'"'));assert.ok(!source.includes('"'+k+'"'));}});
  test('Nenhum endereço de Apps Script no código público',()=>assert.ok(!files.some(f=>/https:\/\/script\.google\.com\/macros\//.test(read(f)))));
  test('Sem usuários de produção predefinidos',()=>assert.equal(run('USUARIOS_PREDEFINIDOS.length'),0));
  test('URL vazia e flag desabilitada',()=>{assert.equal(run('URL_API_PLANILHA'),'');assert.equal(run('API_DEV_LIBERADA'),false);});
  test('Sessão de produção não é lida',()=>assert.equal(run('obterSessaoAtual()'),null));
  test('Sessão DEV antiga também não é aceita durante manutenção',()=>assert.equal(run('exigirAutenticacao("index.html")'),null));
  test('Criação de sessão bloqueada',()=>assert.throws(()=>run('salvarSessaoAtual({id:"dev",nome:"Teste"})'),/indisponível/));
  test('Logout só remove chaves DEV',()=>{run('encerrarSessao()');for(const s of [localStorage,sessionStorage]){assert.equal(s.getItem(old),sessionOld);assert.equal(s.getItem(dev),null);}});
  await assert.rejects(run('portalApiGet("acao=listarUsuarios")'),/bloqueada/);n++;console.log('GET bloqueado | OK');
  await assert.rejects(run('portalApiPost({acao:"criar"})'),/bloqueada/);n++;console.log('POST bloqueado | OK');
  await assert.rejects(run('portalFetchApi("https://example.invalid/exec")'),/bloqueada/);n++;console.log('URL externa fornecida ao transporte bloqueada | OK');
  test('Nenhuma chamada fetch executada',()=>assert.equal(requests,0));
  test('Chamadas fetch restantes limitadas a SW e ViaCEP (CSP bloqueia ViaCEP)',()=>{for(const f of scripts){if(f==='sw.js')continue;for(const m of read(f).matchAll(/\bfetch\(([^\n]*)/g))assert.ok(m[1].startsWith('`https://viacep.com.br/'),f);}});
  test('CSP em todas as páginas HTML não vazias',()=>{for(const f of files.filter(f=>f.endsWith('.html')&&read(f).trim()))assert.ok(read(f).includes('content="connect-src \'none\'"'),f);});
  test('Login legado não executa e formulário está inerte',()=>{const s=read('index.html');assert.ok(!s.includes('<script src="login/login.js">'));assert.ok(s.includes('id="form-login" style="display: none;" onsubmit="event.preventDefault()" inert'));});
  test('Cache exclusivo DEV com versão igual à configuração',()=>assert.ok(read('sw.js').includes('const CACHE_NAME = "portal-bigmais-dev-'+run('VERSAO_PORTAL')+'";')));
  console.log(`ISOLAMENTO DEV CONFERIDO: ${n} testes aprovados; nenhuma rede ou planilha acessada.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
