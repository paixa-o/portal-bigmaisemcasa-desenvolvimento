import assert from 'node:assert/strict';
import { readFileSync,writeFileSync,mkdirSync,existsSync,lstatSync,realpathSync } from 'node:fs';
import { resolve,dirname,relative,sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { lerConstante,validarMetadado,validarRedirecionamento } from './validar-contratos-publicacao.mjs';

const DEV='lnvasplogizmwksncqhs', OFICIAL='vhjmucuhtgljqskxuhim';
const PUBLICA_OFICIAL='sb_publishable_VrgM4wlYYBrB48E6fAnHjw_8Qlgmc6d';
const DEV_CALLBACK='https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento/recuperar-senha.html';
const CALLBACKS=['https://bigmaisemcasa.github.io/portal-bigmaisemcasa/recuperar-senha.html','https://paixa-o.github.io/portal-bigmaisemcasa/recuperar-senha.html'];
const VERSAO='v6.0.17-rc1';
const hash=b=>createHash('sha256').update(b).digest('hex');
const ler=(p)=>readFileSync(p,'utf8');
const texto=/\.(?:html|js|mjs|json|css|svg)$/i;
function trocar(s,a,b,arquivo){
  assert.equal(s.split(a).length-1,1,'Trecho inesperado: '+arquivo+' -> '+a.slice(0,60));
  return s.replace(a,b);
}
export function montarCandidato(raiz,destino){
  raiz=realpathSync(raiz);destino=resolve(destino);
  // Somente diretório separado, inexistente, fora da árvore de publicação.
  assert.ok(!existsSync(destino),'Destino já existe: não sobrescrever');
  assert.ok(!destino.startsWith(raiz+sep)&&destino!==raiz,'Destino deve estar fora do repositório');
  const workflow=ler(resolve(raiz,'.github/workflows/publicar-desenvolvimento-v5.yml'));
  const m=workflow.match(/done <<'ARQUIVOS'\s*\n([\s\S]*?)\n\s*ARQUIVOS/);
  assert.ok(m,'Lista pública ausente');
  const arquivos=m[1].trim().split('\n').map(x=>x.trim());
  assert.equal(new Set(arquivos).size,arquivos.length,'Arquivos duplicados');
  const anterior=JSON.parse(ler(resolve(raiz,'versao.json'))).versao;
  assert.equal(anterior,'v6.0.16','Rever versão base');
  const origemController=ler(resolve(raiz,'global/js/portal-supabase.js'));
  const publicaDev=lerConstante(origemController,'EDGE_PUBLIC_KEY');
  assert.match(publicaDev,/^sb_publishable_[A-Za-z0-9_-]+$/);
  assert.notEqual(publicaDev,PUBLICA_OFICIAL);
  const relatorio=[];
  for(const arquivo of arquivos){
    assert.ok(!arquivo.startsWith('/')&&!arquivo.split('/').includes('..')&&!/^(docs|tests|supabase|scripts|\.github)\//.test(arquivo),'Arquivo interno na lista: '+arquivo);
    const p=resolve(raiz,arquivo);
    assert.ok(lstatSync(p).isFile()&&!lstatSync(p).isSymbolicLink()&&realpathSync(p).startsWith(raiz+sep),'Origem inválida: '+arquivo);
    const original=readFileSync(p);
    let saida=original;
    if(texto.test(arquivo)){
      let s=original.toString('utf8');
      s=s.replaceAll(DEV,OFICIAL).replaceAll(publicaDev,PUBLICA_OFICIAL).replaceAll(anterior,VERSAO);
      if(arquivo==='global/js/config.js'){
        s=trocar(s,"const AMBIENTE_PORTAL = 'desenvolvimento';","const AMBIENTE_PORTAL = 'producao';",arquivo);
      }else if(arquivo==='global/js/portal-supabase.js'){
        s=trocar(s,'bigmais:desenvolvimento:'+OFICIAL+':session:v1','bigmais:producao:'+OFICIAL+':session:v1',arquivo);
        s=trocar(s,"'"+DEV_CALLBACK+"',",CALLBACKS.map(x=>"'"+x+"',").join('\n      '),arquivo);
        // Comunicação de ensaio permanece deliberadamente bloqueada até aprovação final.
        assert.match(s,/const PORTAL_COMUNICACAO_PRODUCAO = false;/);
        assert.match(s,/const PORTAL_ENSAIO = true;/);
      }else if(arquivo==='coletor/app.mjs'){
        s=trocar(s,"callback.href !==\n    '"+DEV_CALLBACK+"'","!"+JSON.stringify(CALLBACKS)+".includes(callback.href)",arquivo);
        s=s.replaceAll('bigmais:coletor:dev:','bigmais:coletor:oficial:');
        s=trocar(s,'Primeiro acesso disponível no coletor de desenvolvimento publicado.','Primeiro acesso disponível no endereço oficial do coletor.',arquivo);
      }else if(arquivo==='coletor/offline.mjs'||arquivo==='coletor/sw.js'){
        s=s.replaceAll('bigmais-coletor-dev','bigmais-coletor-oficial');
      }else if(arquivo==='entregas/motorista/motorista.js'){
        s=s.replaceAll('bigmais:minhas-entregas:dev:','bigmais:minhas-entregas:oficial:');
      }else if(arquivo.endsWith('manifest.json')){
        s=s.replaceAll(' — Desenvolvimento',' — Candidato');
      }
      // Não trocar o sufixo -dev de RPC/Edge sem aprovar a implementação do servidor.
      assert.ok(!s.includes(DEV)&&!s.includes(publicaDev)&&!s.includes('portal-bigmaisemcasa-desenvolvimento'),'Referência DEV restante: '+arquivo);
      assert.ok(!/sb_secret_[A-Za-z0-9_-]{10,}|SUPABASE_SERVICE_ROLE_KEY|script\.google\.com\/macros/.test(s),'Segredo/dependência proibida: '+arquivo);
      saida=Buffer.from(s);
    }
    const out=resolve(destino,arquivo);
    mkdirSync(dirname(out),{recursive:true});
    writeFileSync(out,saida,{flag:'wx',mode:0o644});
    if(/\.(?:js|mjs)$/.test(arquivo)){
      const r=spawnSync(process.execPath,['--check',out],{encoding:'utf8'});
      assert.equal(r.status,0,'Sintaxe inválida: '+arquivo+' '+r.stderr);
    }
    relatorio.push({arquivo,alterado:!original.equals(saida),sha256:hash(saida)});
  }
  const ver=JSON.parse(ler(resolve(destino,'versao.json'))).versao;
  assert.equal(ver,VERSAO);
  assert.equal(lerConstante(ler(resolve(destino,'global/js/config.js')),'AMBIENTE_PORTAL'),'producao');
  assert.equal(lerConstante(ler(resolve(destino,'global/js/config.js')),'VERSAO_PORTAL'),ver);
  for(const arq of ['index.html','entregas/motorista/index.html','horas/index.html','coletor/index.html']){
    validarMetadado(ler(resolve(destino,arq)),'portal-versao',ver);
  }
  validarMetadado(ler(resolve(destino,'index.html')),'portal-comunicacao','ensaio');
  validarRedirecionamento(ler(resolve(destino,'entregas/motorista.html')));
  for(const arq of arquivos.filter(x=>x.endsWith('.html'))){
    for(const m of ler(resolve(destino,arq)).matchAll(/<(?:link|script)\b[^>]*?\b(?:href|src)=["']([^"']+)["'][^>]*>/gi)){
      const url=m[1].split(/[?#]/)[0];
      if(!/\.(?:css|m?js)$/i.test(url)||/^(?:[a-z]+:|\/\/)/i.test(url))continue;
      const p=resolve(dirname(resolve(destino,arq)),url);
      assert.ok(p.startsWith(destino+sep)&&existsSync(p),'Asset ausente: '+arq+' -> '+url);
    }
  }
  for(const arq of ['entregas/motorista.html','entregas/motorista/index.html','recuperar-senha.html','coletor/index.html','acompanhar/index.html','global/js/novidades-portal.js']){
    assert.ok(arquivos.includes(arq),'Rota obrigatória ausente: '+arq);
  }
  const resultado={versao:ver,status:'CANDIDATO_NAO_LIBERADO',comunicacao:'ensaio',pendencias:['delta SQL validado','serviços Edge','compatibilidade hotfix','backup e restauração','homologação e autorização final'],arquivos:relatorio};
  // Relatório separado dos arquivos públicos.
  writeFileSync(destino+'.inventario.json',JSON.stringify(resultado,null,2)+'\n',{flag:'wx'});
  console.log('CANDIDATO_NAO_LIBERADO | '+relatorio.length+' arquivos | '+relatorio.filter(x=>x.alterado).length+' adaptados | '+ver+' | comunicação em ensaio');
  return resultado;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  assert.ok(process.argv[2],'Informe destino novo fora do repositório');
  montarCandidato(resolve('.'),process.argv[2]);
}
