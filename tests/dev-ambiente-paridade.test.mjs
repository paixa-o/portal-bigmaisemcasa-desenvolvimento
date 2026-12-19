import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const publicos=['index.html','home.html','recuperar-senha.html','manifest.json','versao.json','sw.js'];
const pastas=['global','producao','coletor','consulta-separacao','entregas','solicitacoes','acompanhar','horas','home','login','admin'];
const exts=new Set(['.js','.mjs','.css','.html','.svg','.json','.webmanifest','.xml']);
function arquivos(p){
 if(!fs.existsSync(p))return [];
 if(fs.statSync(p).isFile())return [p];
 return fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>arquivos(path.join(p,e.name)));
}
const lista=[...publicos.flatMap(arquivos),...pastas.flatMap(arquivos)].filter(p=>exts.has(path.extname(p).toLowerCase()));
test('aplicacao e PWA identificados como desenvolvimento 7.3.4',()=>{
 const conf=fs.readFileSync('global/js/config.js','utf8');
 const versao=JSON.parse(fs.readFileSync('versao.json','utf8'));
 const site=fs.readFileSync('index.html','utf8');
 assert.match(conf,/AMBIENTE_PORTAL\s*=\s*["']desenvolvimento["']/);
 assert.equal(versao.versao,'v7.3.4');
 assert.match(site,/content="desenvolvimento"/);
 assert.match(site,/lnvasplogizmwksncqhs\.supabase\.co/);
 assert.match(JSON.parse(fs.readFileSync('manifest.json','utf8')).name,/Desenvolvimento/);
 assert.equal(fs.existsSync('CNAME'),false,'Não configurar o domínio oficial no DEV');
});
test('nenhum recurso publico aponta para a operacao oficial',()=>{
 assert(lista.length>60,'Inventario publico incompleto');
 for(const p of lista){
  const s=fs.readFileSync(p,'utf8');
  assert(!s.includes('vhjmucuhtgljqskxuhim'),p+' referencia banco oficial');
  assert(!s.includes('portalbigmaisemcasa.com.br'),p+' referencia dominio oficial');
  assert(!s.includes('bigmaisemcasa.github.io/portal-bigmaisemcasa'),p+' referencia projeto oficial');
  assert(!s.includes('-desenvolvimento-desenvolvimento'),p+' tem URL DEV duplicada');
  assert(!/bigmais-producao(?!-dev)/.test(s),p+' chama endpoint oficial de producao');
 }
});
test('consulta e coletor mantem endpoints experimentais',()=>{
 const modulo=fs.readFileSync('global/js/servico-supabase.js','utf8');
 const coletor=fs.readFileSync('coletor/app.mjs','utf8');
 assert.match(modulo,/bigmais-producao-dev/);
 assert.match(coletor,/bigmais-producao-dev/);
 assert.match(coletor,/lnvasplogizmwksncqhs\.supabase\.co/);
});
