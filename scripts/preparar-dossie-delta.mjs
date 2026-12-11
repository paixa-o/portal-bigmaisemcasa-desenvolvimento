// Gera um dossiê privado de revisão, NÃO SQL de implantação.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,sep,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {alvos as origem,transformarDefinicao} from './preparar-origem-oficial.mjs';
import {adicionais,transformar} from './preparar-producao-oficial.mjs';
export const chave=x=>x.esquema+'.'+x.nome+'('+x.tipos+')';
export function validarCatalogo(rows,expected){
 assert.ok(Array.isArray(rows)&&rows.length===expected.length,'Quantidade de funções divergente');
 const result=new Map(rows.map(x=>[chave(x),x]));
 assert.equal(result.size,expected.length,'Assinaturas duplicadas');
 for(const e of expected){
  const r=result.get(e.assinatura);assert.ok(r,'Assinatura ausente: '+e.assinatura);
  for(const k of ['hash','retorno','definer','anon','authenticated','service'])assert.equal(r[k],e[k],'Catálogo divergente: '+e.assinatura+' / '+k);
  assert.equal(createHash('md5').update(r.def,'utf8').digest('hex'),e.hash,'Definição adulterada: '+e.assinatura);
 }
 return result;
}
export function prepararDossie(manifest,oficial,dev){
 assert.equal(manifest.status,'BLOQUEADO');
 const old=validarCatalogo(oficial,manifest.oficial),next=validarCatalogo(dev,manifest.dev),grupos=new Map();
 assert.equal(manifest.delta.length,113);
 for(const x of manifest.delta){
  const r=next.get(x.assinatura),o=old.get(x.assinatura);assert.ok(r);
  assert.equal(!!o,x.situacao==='reconciliar');
  let candidate='NÃO PREPARADO: revisão individual obrigatória.';
  if(x.preparacao==='adaptacao-parcial'){
   const a=origem.find(t=>t.nome===r.nome),b=adicionais.find(t=>t.nome===r.nome);
   assert.ok(a||b,'Adaptação não localizada');
   candidate=a?transformarDefinicao(r.nome,r.def):transformar(r.nome,r.def);
  }else if(x.preparacao==='ensaio-isolado'||x.preparacao==='fixture-finalidade')candidate=r.def;
  const lines=grupos.get(x.grupo)||[];
  lines.push(['============================================================','ASSINATURA '+x.assinatura,'SITUAÇÃO '+x.situacao+' / '+x.preparacao,'DEPENDÊNCIAS TEXTUAIS '+x.dependencias_textuais_delta.join(', '),'OFICIAL ANTES (quando existente):',o?.def||'NOVA','DEV ATUAL: definição para revisão, não aprovada para produção',r.def,'CANDIDATO PARCIAL (não implantável):',candidate,'GRANTS DEV: '+JSON.stringify({anon:r.anon,authenticated:r.authenticated,service:r.service}),''].join('\n'));
  grupos.set(x.grupo,lines);
 }
 return grupos;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [official,dev,out]=process.argv.slice(2),root=resolve(fileURLToPath(new URL('..',import.meta.url)));
 assert.ok([official,dev,out].every(p=>p&&isAbsolute(p)&&resolve(p)!==root&&!resolve(p).startsWith(root+sep)),'Caminhos privados fora do repositório');
 assert.ok(!existsSync(out),'Não sobrescrever dossiê');
 const ler=p=>JSON.parse(readFileSync(p,'utf8'));
 const m=ler(resolve(root,'docs/liberacao/manifesto-delta-funcoes-2026-12-11.json')),g=prepararDossie(m,ler(official),ler(dev));
 mkdirSync(out,{mode:0o700});
 for(const [k,v] of g){assert.match(k,/^[a-z]+$/);writeFileSync(resolve(out,k+'.txt'),'BLOQUEADO: revisão privada. NÃO EXECUTAR. Sem COMMIT ou grants de implantação.\n\n'+v.join('\n'),{flag:'wx',mode:0o600});}
 console.log('Dossiê privado gerado, sem conexão ou implantação: '+g.size+' grupos.');
}
