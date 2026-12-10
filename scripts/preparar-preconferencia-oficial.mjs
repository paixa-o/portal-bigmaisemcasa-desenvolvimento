// Gera APENAS um pacote de pré-conferência, fora da árvore publicada.
// Nunca executa chamadas de rede, deploy, SQL ou login. A CSP adicional
// desabilita conexões, formulários e workers em todas as páginas do ensaio.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, existsSync, lstatSync } from 'node:fs';
import { dirname, resolve, relative, sep, extname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lerAtributos, lerConstante, validarMetadado, validarRedirecionamento } from './validar-contratos-publicacao.mjs';

const root = resolve('.');
const official = resolve(process.argv[2] || '_referencia-oficial');
const output = resolve(process.argv[3] || '_preconferencia-oficial');
assert.notEqual(root, output);
assert.ok(!existsSync(output), 'Pasta de saída já existe; não sobrescrever.');
assert.ok(!output.startsWith(official + sep), 'Saída não pode modificar referência oficial.');
const version = 'v7.0.0';
const devRef = 'lnvasplogizmwksncqhs';
const prodRef = 'vhjmucuhtgljqskxuhim';
const devHost = 'https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento/';
const prodHost = 'https://bigmaisemcasa.github.io/portal-bigmaisemcasa/';
const mirror = 'https://paixa-o.github.io/portal-bigmaisemcasa/';
const source = (p) => readFileSync(resolve(root,p),'utf8');
const officialSource = (p) => readFileSync(resolve(official,p),'utf8');
const key = (s) => {
  const k = [...new Set(s.match(/sb_publishable_[A-Za-z0-9_-]+/g) || [])];
  assert.equal(k.length, 1, 'Chave pública ausente ou ambígua');
  return k[0];
};
const prodKey = key(officialSource('global/js/portal-supabase.js'));
const devKey = key(source('global/js/portal-supabase.js'));
assert.notEqual(prodKey,devKey);
assert.ok(officialSource('global/js/portal-supabase.js').includes(prodRef));
assert.ok(officialSource('global/js/recuperar-senha-nativo.js').includes(prodKey));
assert.ok(officialSource('entregas/motorista/motorista.js').includes(prodKey));
assert.equal(lerConstante(officialSource('global/js/config.js'),'AMBIENTE_PORTAL'),'producao');
const files = JSON.parse(source('docs/liberacao/arquivos-publicos-preconferencia.json'));
assert.ok(Array.isArray(files) && new Set(files).size===files.length);
const htmlLock = '<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; form-action \'none\'; worker-src \'none\'">';
const write = (p,s) => {
  const target = resolve(output,p);
  assert.ok(target.startsWith(output+sep));
  mkdirSync(dirname(target),{recursive:true});
  writeFileSync(target,s);
};
const exact = (s,a,b) => { assert.ok(s.includes(a),'Contrato de adaptação ausente');return s.replaceAll(a,b); };
const variants = [
 ['bigmais:desenvolvimento:'+devRef+':session:v1','bigmais:producao:'+prodRef+':session:v1'],
 ['bigmais-coletor-dev-static-34','bigmais-coletor-prod-static-7.0.0'],
 ['bigmais-coletor-dev-static-','bigmais-coletor-prod-static-'],
 ['bigmais-coletor-dev-offline','bigmais-coletor-prod-offline'],
 ['bigmais-coletor-dev:','bigmais-coletor-prod:'],
 ['bigmais-producao-dev','bigmais-producao'],
 ['bigmais-consulta-cliente-dev','bigmais-consulta-cliente'],
 [devRef,prodRef],[devKey,prodKey],[devHost,prodHost]
];
for(const file of files){
  assert.ok(typeof file==='string'&&!file.startsWith('/')&&!file.split('/').includes('..'));
  assert.ok(!/^(docs|scripts|supabase|tests|colaboradores|\.github)\//.test(file));
  const input=resolve(root,file);
  assert.ok(input.startsWith(root+sep)&&lstatSync(input).isFile()&&!lstatSync(input).isSymbolicLink());
  if(!/\.(?:html|css|m?js|json|svg)$/.test(file)){write(file,readFileSync(input));continue;}
  let s=source(file);
  for(const [a,b] of variants)s=s.replaceAll(a,b);
  // Só identificadores públicos e cache-busting. Não modifica regras de autorização.
  if(file==='global/js/config.js') s='const VERSAO_PORTAL = "v7.0.0";\nconst AMBIENTE_PORTAL = "producao";\n';
  if(file==='versao.json')s=JSON.stringify({versao:version},null,2)+'\n';
  if(file==='global/js/portal-supabase.js'){
    s=exact(s,"'"+prodHost+"recuperar-senha.html',","'"+prodHost+"recuperar-senha.html',\n      '"+mirror+"recuperar-senha.html',");
    s=exact(s,"destino.searchParams.set('v', 'v6.0.16');","destino.searchParams.set('v', 'v7.0.0');");
    // Os dois fluxos operacionais do RH usam a normalização e validação histórica.
    // Rejeitar o caminho de demonstração, em vez de relaxar validações financeiras.
    s=exact(s,"function consolidar(registros, mes, loja = '', historico = false) {",
      "function consolidar(registros, mes, loja = '', historico = false) {\n    if (historico !== true) throw Error('Exportação exige histórico validado.');");
    const inicio=s.indexOf('      if (\n        !historico &&\n        (!/^DEV');
    const fim=s.indexOf('      ids.add(r.id);',inicio);
    assert.ok(inicio>=0&&fim>inicio,'Validação de massa fictícia não localizada');
    s=s.slice(0,inicio)+s.slice(fim);
    // A conferência histórica anterior já valida IDs, datas, quantidade e centavos.
    assert.ok(!s.includes('Registro fictício de desenvolvimento'),'Massa de relatório residual');
    // Modo ensaio permanece ativo até a validação do lançamento.
    assert.ok(s.includes('const PORTAL_ENSAIO = true;')&&s.includes('const PORTAL_COMUNICACAO_PRODUCAO = false;'));
  }
  if(file==='coletor/app.mjs'){
    s=exact(s,"callback.href !==\n    '"+prodHost+"recuperar-senha.html'","!['"+prodHost+"recuperar-senha.html','"+mirror+"recuperar-senha.html'].includes(callback.href)");
    s=exact(s,'Primeiro acesso disponível no coletor de desenvolvimento publicado.','Primeiro acesso disponível no coletor publicado no endereço autorizado.');
  }
  if(file==='producao/coletor-ui.mjs'){
    // A pré-conferência oficial nunca aceita o mapa de etiquetas da massa fictícia.
    const inicio=s.indexOf('// Vínculos exclusivos da massa fictícia');
    const fim=s.indexOf('// Alguns equipamentos imprimem',inicio);
    assert.ok(inicio>=0&&fim>inicio,'Bloco de etiquetas experimentais não localizado');
    s=s.slice(0,inicio)+s.slice(fim);
    s=exact(s,'  const sku = vinculosEtiquetaDEV[etiqueta.identificacao];\n','');
    s=exact(s,
      "(i.piloto_real === true\n            ? eanCurtoCorrespondeEtiqueta(i.ean, etiqueta)\n            : i.ean === etiqueta.identificacao &&\n              sku &&\n              i.sku === sku &&\n              i.loja_id === 'loja-9-5181')",
      'i.piloto_real === true && eanCurtoCorrespondeEtiqueta(i.ean, etiqueta)');
    assert.ok(!s.includes('vinculosEtiquetaDEV'),'Vínculo fictício residual');
    // A flag ainda é exigida: o contrato SQL oficial precisa ser reconciliado.
  }
  if(file==='coletor/sw.js'){
    // Todos os estilos carregados pela página devem estar disponíveis sem rede.
    s=exact(s,"  './estilo.css?v=13',","  './estilo.css?v=13',\n  '../global/css/foco-formularios.css?v=1',\n  '../global/css/conforto-visual.css?v=2',");
  }
  if(file==='manifest.json'||file==='entregas/motorista/manifest.json'||file==='coletor/manifest.json'){
    const m=JSON.parse(s);
    if(file==='manifest.json'){m.name='Portal Bigmais em Casa';m.short_name='Bigmais em Casa';}
    if(file==='entregas/motorista/manifest.json'){m.name='Minhas Entregas — Bigmais em Casa';m.short_name='Entregas';}
    if(file==='coletor/manifest.json'){m.name='Bigmais Coletor';m.short_name='Coletor';}
    s=JSON.stringify(m,null,2)+'\n';
  }
  // Todos os recursos CSS/JS versionados usam a mesma revisão, inclusive imports e precache.
  s=s.replace(/(\.(?:css|m?js)\?v=)[A-Za-z0-9._-]+/g,'$1'+version);
  if(file.endsWith('.html')){
    s=s.replace(/(<meta\s+name="portal-versao"\s+content=")[^"]+(")/g,'$1'+version+'$2');
    s=s.replaceAll('v6.0.16 · Desenvolvimento','v7.0.0 · Pré-conferência');
    s=s.replaceAll('class="badge-versao-cabecalho">v6.0.16','class="badge-versao-cabecalho">v7.0.0');
    s=s.replaceAll('_portal=v6.0.16','_portal=v7.0.0');
    s=exact(s,'<head>','<head>\n    '+htmlLock);
  }
  if(/sb_secret_|SUPABASE_SERVICE_ROLE_KEY|script\.google\.com\/macros/.test(s))throw Error('Possível segredo ou integração legada em '+file);
  if(s.includes(devRef)||s.includes(devKey)||s.includes(devHost))throw Error('Ambiente DEV residual em '+file);
  write(file,s);
}
// Rotas antigas com destino na entrada autenticada, sem carregar scripts de Apps Script.
const legacy={
 'home.html':'./index.html','admin/usuarios.html':'../index.html',
 'entregas/index.html':'../index.html','entregas/lancamentos-dev.html':'../index.html',
 'solicitacoes/index.html':'../index.html','solicitacoes/devolucao/index.html':'../../index.html',
 'solicitacoes/estorno/index.html':'../../index.html'
};
for(const [file,dest] of Object.entries(legacy)){
  assert.ok(existsSync(resolve(official,file)),'Rota legada não confirmada');
  write(file,'<!doctype html>\n<html lang="pt-BR"><head>'+htmlLock+'<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="0; url='+dest+'"><title>Portal Bigmais em Casa</title></head><body><main><h1>Portal Bigmais em Casa</h1><p>O módulo foi integrado à central autenticada.</p><a href="'+dest+'">Abrir portal</a></main></body></html>\n');
  files.push(file);
}
for(const file of ['entregas/manifest.json','entregas/sw.js']){
  const s=officialSource(file);
  assert.ok(!/sb_secret_|SUPABASE_SERVICE_ROLE_KEY|script\.google\.com/.test(s));
  write(file,s);files.push(file);
}
const read=(p)=>readFileSync(resolve(output,p),'utf8');
const local=(file,url)=>{
  if(!url||/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\/)/i.test(url))return;
  const target=resolve(output,dirname(file),url.split(/[?#]/)[0]);
  assert.ok(target.startsWith(output+sep)&&existsSync(target),'Recurso local ausente: '+file+' -> '+url);
};
for(const file of files){
  if(file.endsWith('.html')){
    const h=read(file);
    assert.ok(h.includes(htmlLock),'CSP de ensaio ausente: '+file);
    for(const tag of ['link','script','img'])for(const a of lerAtributos(h,tag))local(file,a.src||a.href);
  }
  if(/\.m?js$/.test(file)){
    const p=spawnSync(process.execPath,['--check',resolve(output,file)],{encoding:'utf8'});
    assert.equal(p.status,0,'Sintaxe inválida: '+file);
    for(const m of read(file).matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+)["']/g))local(file,m[1]);
  }
  if(file.endsWith('.css'))for(const m of read(file).matchAll(/url\(\s*["']?([^)'"]+?)["']?\s*\)/g))local(file,m[1].trim());
  if(file.endsWith('manifest.json')){
    const m=JSON.parse(read(file));
    for(const i of m.icons||[])local(file,i.src);
    local(file,m.start_url);
  }
}
for(const f of ['index.html','entregas/motorista/index.html','horas/index.html','coletor/index.html'])validarMetadado(read(f),'portal-versao',version);
assert.equal(lerConstante(read('global/js/config.js'),'VERSAO_PORTAL'),version);
assert.equal(lerConstante(read('global/js/config.js'),'AMBIENTE_PORTAL'),'producao');
validarRedirecionamento(read('entregas/motorista.html'));
const worker=read('coletor/sw.js');
for(const m of worker.matchAll(/['"]((?:\.\/|\.\.\/)[^'"]+)['"]/g))local('coletor/sw.js',m[1]);
assert.ok(worker.includes('bigmais-coletor-prod-static-7.0.0'));
assert.ok(read('coletor/offline.mjs').includes('bigmais-coletor-prod-offline'));
const hashes=files.sort().map(path=>({path,sha256:createHash('sha256').update(readFileSync(resolve(output,path))).digest('hex')}));
const report={status:'BLOQUEADO_PARA_PUBLICACAO',versao:version,arquivos:files.length,rotas_legadas:Object.keys(legacy),rede:'bloqueada por CSP adicional; comunicação em ensaio; não abrir no ambiente ativo',pendencias:['SQL completo e ensaio','Edge oficiais ainda não implantadas','guardas de piloto e relatórios fictícios','hotfixes oficiais e aceite das rotas','backup restaurável e autorização','remover trava de ensaio somente em candidato final revisado'],hashes};
writeFileSync(resolve(output,'NAO-PUBLICAR.json'),JSON.stringify(report,null,2)+'\n');
console.log('PRECONFERENCIA_OK '+JSON.stringify({arquivos:files.length,rotas:Object.keys(legacy).length,versao:version,status:report.status}));
