import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const original=process.argv[2];
assert(original&&fs.existsSync(original),'Backup DEV ausente');
const devBefore=fs.readFileSync(path.join(original,'portal-supabase.js'),'utf8');
const devCollector=fs.readFileSync(path.join(original,'coletor-app.mjs'),'utf8');
const prodController=fs.readFileSync('global/js/portal-supabase.js','utf8');
const keyRx=/sb_publishable_[A-Za-z0-9_-]+/g;
const unica=(t)=>[...new Set(t.match(keyRx)||[])];
const devKeys=unica(devBefore),prodKeys=unica(prodController);
assert.equal(devKeys.length,1,'Chave pública DEV precisa ser única');
assert.equal(prodKeys.length,1,'Chave pública de origem precisa ser única');
assert(unica(devCollector).includes(devKeys[0]),'Chave do coletor DEV divergente');
assert.notEqual(devKeys[0],prodKeys[0],'As chaves DEV e PROD não podem coincidir');
const origem='vhjmucuhtgljqskxuhim';
const destino='lnvasplogizmwksncqhs';
const dominioDev='https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento';
const pastas=['global','producao','coletor','consulta-separacao','entregas','solicitacoes','acompanhar','horas','home','login','admin'];
const arquivosRaiz=['index.html','home.html','recuperar-senha.html','manifest.json','versao.json','sw.js'];
const extensoes=new Set(['.js','.mjs','.css','.html','.svg','.json','.webmanifest','.xml']);
function listar(arq){
 if(!fs.existsSync(arq))return [];
 const st=fs.statSync(arq);
 if(st.isFile())return [arq];
 return fs.readdirSync(arq,{withFileTypes:true}).flatMap(e=>listar(path.join(arq,e.name)));
}
let alterados=0;
for(const arquivo of [...arquivosRaiz.flatMap(listar),...pastas.flatMap(listar)]){
 if(!extensoes.has(path.extname(arquivo).toLowerCase()))continue;
 const v=fs.readFileSync(arquivo,'utf8');
 let n=v.replaceAll(prodKeys[0],devKeys[0])
  .replaceAll(origem,destino)
  .replaceAll('https://portalbigmaisemcasa.com.br',dominioDev)
  .replaceAll('https://bigmaisemcasa.github.io/portal-bigmaisemcasa',dominioDev)
  .replaceAll('https://paixa-o.github.io/portal-bigmaisemcasa',dominioDev)
  .replaceAll('-desenvolvimento-desenvolvimento','-desenvolvimento')
  .replace(/bigmais-producao(?!-dev)/g,'bigmais-producao-dev')
  .replace(/bigmais-consulta-cliente(?!-dev)/g,'bigmais-consulta-cliente-dev');
 if(n!==v){fs.writeFileSync(arquivo,n);alterados++;}
}
fs.writeFileSync('global/js/config.js',
 'const VERSAO_PORTAL = "v7.3.4";\nconst AMBIENTE_PORTAL = "desenvolvimento";\n');
const indice=fs.readFileSync('index.html','utf8')
 .replace('content="producao"','content="desenvolvimento"')
 .replace('<title>Portal Bigmais em Casa</title>','<title>Portal Bigmais em Casa — Desenvolvimento</title>')
 .replace('Portal Bigmais em Casa • v7.3.4 · Produção','Portal Bigmais em Casa • v7.3.4 · Desenvolvimento');
fs.writeFileSync('index.html',indice);
for(const [arquivo,nome,curto] of [
 ['manifest.json','Portal Bigmais em Casa — Desenvolvimento','Bigmais DEV'],
 ['coletor/manifest.json','Coletor Bigmais — Desenvolvimento','Coletor DEV'],
 ['coletor/manifest-acougue.json','Açougue Bigmais — Desenvolvimento','Açougue DEV'],
 ['consulta-separacao/manifest.json','Consulta Bigmais — Desenvolvimento','Consulta DEV'],
 ['entregas/motorista/manifest.json','Entregas Bigmais — Desenvolvimento','Entregas DEV']
]){
 if(!fs.existsSync(arquivo))continue;
 const x=JSON.parse(fs.readFileSync(arquivo,'utf8'));
 x.name=nome;x.short_name=curto;
 fs.writeFileSync(arquivo,JSON.stringify(x,null,2)+'\n');
}
for(const qr of ['acesso-qr.svg','acesso-acougue-qr.svg']){
 const velho=path.join(original,qr),novo=path.join('coletor',qr);
 if(fs.existsSync(velho)&&fs.existsSync(novo))fs.copyFileSync(velho,novo);
}
if(fs.existsSync('CNAME'))fs.unlinkSync('CNAME');
for(const arq of [...arquivosRaiz.flatMap(listar),...pastas.flatMap(listar)]){
 if(!extensoes.has(path.extname(arq).toLowerCase()))continue;
 const s=fs.readFileSync(arq,'utf8');
 assert(!s.includes(origem),'Referência à base oficial em '+arq);
 assert(!s.includes(prodKeys[0]),'Chave oficial em '+arq);
 assert(!s.includes('portalbigmaisemcasa.com.br'),'Domínio oficial em '+arq);
 assert(!s.includes('-desenvolvimento-desenvolvimento'),'URL DEV duplicada em '+arq);
 assert(!s.includes('bigmaisemcasa.github.io/portal-bigmaisemcasa'),'GitHub Pages oficial em '+arq);
 assert(!/bigmais-producao(?!-dev)/.test(s),'Endpoint de Produção oficial em '+arq);
}
const documento=`# Base candidata de paridade — Desenvolvimento (19/12/2026)

Esta ramificação foi preparada automaticamente a partir do commit oficial
\`5738667e3bf6e0dd608a324443cf6d970f9ddd3d\` (portal 7.3.4).

## O que foi sincronizado
Código frontend, módulos, testes, SQL de referência e documentação da versão oficial.
As referências públicas de Supabase, chaves publicáveis, domínios e endpoints DEV foram
alteradas exclusivamente nos ativos do site. O conjunto de fluxos deve ser testado
novamente no ambiente experimental antes da promoção.

## O que NÃO foi sincronizado
Banco de dados, dados, usuários, sessões, migrações aplicadas, funções Edge instaladas,
segredos do ambiente, configurações do GitHub Pages, filas offline dos aparelhos.
As Edge Functions do diretório \`supabase/\` são **referência da Produção**
e não devem ser implantadas no experimental sem revisar URLs, origem CORS,
nomes de função, privilégios e contratos RPC.

## Condições obrigatórias para ativar no endereço de desenvolvimento
1. Confirmar que PostgreSQL experimental está acessível e comparar esquema/RPC
   à Produção; instalar apenas migrações validadas, sem copiar dados reais.
2. Preparar Edge Functions experimentais compatíveis com as operações da v7.3.4,
   incluindo consulta v3 delegada e v4 Admin (ou fallback comprovado).
3. Atualizar o workflow de publicação DEV antigo (seletor de arquivos
   e testes) para a estrutura v7.3.4.
4. Validar login, lojas 8/9, DEV/TRC, importação, Separação, Mapas, Designações,
   Coletor, Açougue, Consulta e PWA em contas e dados de homologação.
5. Conferir todos os links/QR codes; a implantação não pode apontar para
   pedidos, chaves ou domínio da Produção.
6. Apenas depois integrar esta candidata à branch publicada de desenvolvimento.

A ramificação \`backup/desenvolvimento-antes-paridade-20261219\` guarda a base anterior.
Nenhuma publicação ou gravação em Supabase ocorre nesta preparação.
`;
fs.writeFileSync('docs/PARIDADE-DESENVOLVIMENTO.md',documento);
console.log('Base DEV segregada, versão 7.3.4; arquivos públicos convertidos:',alterados);
