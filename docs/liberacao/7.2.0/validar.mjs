import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const [front,base]=process.argv.slice(2).map(x=>resolve(x));
const root=dirname(fileURLToPath(import.meta.url));
const read=p=>readFileSync(p,'utf8');
const walk=(r,sub='')=>readdirSync(resolve(r,sub),{withFileTypes:true}).flatMap(e=>e.name==='.git'?[]:e.isDirectory()?walk(r,sub+e.name+'/'):[sub+e.name]);
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const allowed=new Set(['acompanhar/index.html','coletor/index.html','coletor/sw.js','entregas/motorista/index.html','global/js/administracao/regras-acesso.js','global/js/config.js','global/js/novidades-portal.js','global/js/portal-supabase.js','horas/index.html','index.html','producao/importador-csv.mjs','producao/permissoes.mjs','producao/previa-ui.mjs','solicitacoes/formularios.js','solicitacoes/regras-operacionais.js','versao.json']);
const paths=walk(base);
assert.deepEqual(walk(front).sort(),paths.sort());
const changed=paths.filter(p=>sha(resolve(front,p))!==sha(resolve(base,p)));
assert.deepEqual(new Set(changed),allowed);
for(const p of changed.filter(p=>/\.(?:js|mjs)$/.test(p))){
 const r=spawnSync(process.execPath,['--check',resolve(front,p)],{encoding:'utf8'});assert.equal(r.status,0,p+' '+r.stderr);
}
assert.equal(JSON.parse(read(resolve(front,'versao.json'))).versao,'v7.2.0');
assert.match(read(resolve(front,'global/js/config.js')),/VERSAO_PORTAL\s*=\s*["']v7\.2\.0["']/);
assert.match(read(resolve(front,'global/js/config.js')),/AMBIENTE_PORTAL\s*=\s*["']producao["']/);
const pages=['index.html','horas/index.html','entregas/motorista/index.html','coletor/index.html','entregas/motorista.html','recuperar-senha.html','acompanhar/index.html'];
for(const p of pages){
 const s=read(resolve(front,p));
 if(['index.html','horas/index.html','entregas/motorista/index.html','coletor/index.html'].includes(p))assert.match(s,/<meta name="portal-versao" content="v7\.2\.0"/);
 for(const m of s.matchAll(/<(?:link|script|img)\b[^>]*?\b(?:href|src)=["']([^"']+)["'][^>]*>/gi)){
  const u=m[1].split(/[?#]/)[0];
  if(!/\.(?:css|m?js|png|svg|json|ico|jpg|webp)$/i.test(u)||/^(?:[a-z]+:|\/\/|\/)/i.test(u))continue;
  assert.ok(existsSync(resolve(dirname(resolve(front,p)),u)),p+' -> '+u);
 }
}
const edge=read(resolve(root,'edge/handler.mjs.txt')),sql=read(resolve(root,'01-delta-oficial.sql.txt'));
assert.match(sql,/RAISE EXCEPTION 'Candidato de migração ainda não liberado'/);
assert.match(sql,/ROLLBACK;\s*$/);assert.match(sql,/OPERACAO_OFICIAL_V1/);
assert.ok(!/PILOTO_REAL_DEV_V1|posvenda_referencias_v1/.test(sql));
assert.match(sql,/ENABLE ROW LEVEL SECURITY/);
assert.match(edge,/BIGMAIS_PRODUCAO_OFICIAL_ATIVA/);
assert.match(edge,/BIGMAIS_ADMIN_EMAIL_OFICIAL/);
assert.match(edge,/BIGMAIS_COLETOR_OFICIAL_ATIVO/);
assert.ok(!edge.includes('lnvasplogizmwksncqhs'));
const {criarHandler}=await import('data:text/javascript;base64,'+Buffer.from(edge).toString('base64'));
assert.equal(typeof criarHandler,'function');
console.log('RC_720_OK | '+paths.length+' arquivos oficiais | '+changed.length+' alterados | '+pages.length+' rotas | SQL protegido e Edge compilada, sem rede de aplicação');
