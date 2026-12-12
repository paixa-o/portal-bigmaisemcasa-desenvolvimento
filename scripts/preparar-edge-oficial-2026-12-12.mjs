// Pacote privado Edge v7, fonte DEV conferida com revisão implantada 19.
// Não implanta, não lê variáveis de ambiente, não copia segredos.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,sep,isAbsolute,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepararProducao,prepararCliente} from './preparar-edge-oficial.mjs';
import {prepararPrimeiroAcesso} from './preparar-primeiro-acesso-oficial.mjs';

export const fontes=Object.freeze({
 'supabase/functions/bigmais-producao-dev/handler.mjs':'47234c7a5451b9521644a53a8a5532857bcbb0cb',
 'producao/importador-csv.mjs':'5d3bbd68e10236d975d69ab389c3866f78f6cc9c',
 'supabase/functions/bigmais-consulta-cliente-dev/index.ts':'984cad1400aea6477c1dcf309a355723d758771f',
 'docs/edge/bigmais-primeiro-acesso-dev22/index.ts':'4242b5cb776eee5a1d6c5902eba507ea3aa9d5e0'
});
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s,'utf8')+'\0').update(s,'utf8').digest('hex');
export function reforcarColetor(s){
 const marker="    const op={coletor_listar:'listar',";
 assert.equal(s.split(marker).length,2,'Contrato coletor divergente');
 const gate="    if(env('BIGMAIS_COLETOR_OFICIAL_ATIVO')!=='sim'||pilotoReal!==true)falhar(423,'Coletor oficial indisponível.');\n";
 assert.ok(!s.includes(gate));
 return s.replace(marker,gate+marker);
}
export function montar({ler,oficial,catalogo}){
 assert.equal(catalogo.status,'BLOQUEADO');
 const src=Object.fromEntries(Object.entries(fontes).map(([p,h])=>{
  const s=ler(p);assert.equal(blob(s),h,'Fonte DEV divergente: '+p);return [p,s];
 }));
 assert.equal(oficial.length,6934,'Fonte oficial de primeiro acesso divergente');
 const prod=reforcarColetor(prepararProducao(src['supabase/functions/bigmais-producao-dev/handler.mjs']));
 const cliente=prepararCliente(src['supabase/functions/bigmais-consulta-cliente-dev/index.ts']);
 const primeiro=prepararPrimeiroAcesso(oficial,src['docs/edge/bigmais-primeiro-acesso-dev22/index.ts']);
 const normalizador=src['producao/importador-csv.mjs'];
 const names=new Set(catalogo.dev.map(x=>x.nome));
 const rpc=[...new Set([prod,cliente,primeiro].flatMap(s=>[...s.matchAll(/(?:\/rest\/v1\/rpc\/|['"])(bigmais_exp_[a-z0-9_]+)['"]/g)].map(x=>x[1])))].sort();
 for(const n of rpc)assert.ok(names.has(n),'RPC ausente no catálogo: '+n);
 for(const s of [prod,cliente,primeiro,normalizador])assert.ok(!s.includes('lnvasplogizmwksncqhs'),'Referência DEV residual');
 assert.ok(prod.includes('BIGMAIS_PRODUCAO_OFICIAL_ATIVA')&&prod.includes('BIGMAIS_COLETOR_OFICIAL_ATIVO'));
 assert.ok(cliente.includes('BIGMAIS_CONSULTA_OFICIAL_ATIVA'));
 assert.ok(primeiro.includes('BIGMAIS_CADASTRO_INTEGRADO_ATIVO'));
 const files={
  'bigmais-producao/handler.mjs':prod,
  'bigmais-producao/importador-csv.mjs':normalizador,
  'bigmais-producao/index.ts':"import {criarHandler} from './handler.mjs';\nimport {prepararImportacao} from './importador-csv.mjs';\nDeno.serve(criarHandler({env:n=>Deno.env.get(n),fetcher:fetch,cryptoImpl:crypto,normalizar:prepararImportacao,gravacao:Deno.env.get('BIGMAIS_PRODUCAO_GRAVACAO_ATIVA')==='sim',permissoesV2:true,permissoesV2Escrita:true,permissoesV2Importacao:true,pilotoReal:true}));\n",
  'bigmais-consulta-cliente/handler.mjs':cliente,
  'bigmais-consulta-cliente/index.ts':"import {criarConsultaCliente} from './handler.mjs';\nDeno.serve(criarConsultaCliente({env:n=>Deno.env.get(n),fetcher:fetch,cryptoImpl:crypto}));\n",
  'bigmais-primeiro-acesso/index.ts':primeiro
 };
 const manifesto={status:'BLOQUEADO',fonteDev:fontes,versoesBase:{producaoDev:19,consultaDev:2,primeiroAcessoDev:7,primeiroAcessoOficial:3},servicos:[{slug:'bigmais-producao',verify_jwt:true},{slug:'bigmais-consulta-cliente',verify_jwt:false},{slug:'bigmais-primeiro-acesso',verify_jwt:false}],rpc,flagsDesativadas:['BIGMAIS_PRODUCAO_OFICIAL_ATIVA','BIGMAIS_COLETOR_OFICIAL_ATIVO','BIGMAIS_PRODUCAO_GRAVACAO_ATIVA','BIGMAIS_CONSULTA_OFICIAL_ATIVA','BIGMAIS_CADASTRO_INTEGRADO_ATIVO'],sha256:Object.fromEntries(Object.entries(files).map(([p,s])=>[p,createHash('sha256').update(s).digest('hex')])),pendencias:['SQL integrado e grants','testes de sessão e escopo','validação Deno e dispositivo','verificar origem IP do endpoint público','homologação e aceite de implantação']};
 return {...files,'NAO-IMPLANTAR.json':JSON.stringify(manifesto,null,2)+'\n'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [checkout,oficial,destino]=process.argv.slice(2);
 const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok([checkout,oficial,destino].every(p=>p&&isAbsolute(p)),'Informe checkout DEV verificado, fonte oficial privada e saída absoluta');
 for(const p of [oficial,destino])for(const base of [root,resolve(checkout)])assert.ok(resolve(p)!==base&&!resolve(p).startsWith(base+sep),'Fonte oficial e saída fora dos repositórios');
 assert.ok(!existsSync(destino),'Não sobrescrever saída');
 const files=montar({ler:p=>readFileSync(resolve(checkout,p),'utf8'),oficial:readFileSync(oficial,'utf8'),catalogo:JSON.parse(readFileSync(resolve(root,'docs/liberacao/manifesto-reconciliacao-2026-12-12.json'),'utf8'))});
 mkdirSync(destino,{mode:0o700});for(const [p,s] of Object.entries(files)){const out=resolve(destino,p);mkdirSync(dirname(out),{recursive:true,mode:0o700});writeFileSync(out,s,{flag:'wx',mode:0o600})}
 console.log('Três serviços preparados privadamente, sem implantação ou ativação.');
}
