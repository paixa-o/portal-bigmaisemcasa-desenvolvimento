import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const workflow=read('.github/workflows/publicar-desenvolvimento-v5.yml');
const lista=workflow.match(/done <<'ARQUIVOS'\s*\n([\s\S]*?)\n\s*ARQUIVOS/);
const arquivos=(lista?.[1]??'').split('\n').map(x=>x.trim()).filter(x=>/\.(m?js|html)$/.test(x));

test('arquivos públicos não apontam para endpoint legado de operações',()=>{
 assert.ok(lista&&arquivos.length>0);
 for(const arquivo of arquivos){
  assert.ok(!/\bbigmais-portal-dev\b/.test(read(arquivo)),arquivo+' referencia endpoint legado');
 }
});

test('arquivos públicos não incluem chave de serviço moderna nem JWT privilegiado literal',()=>{
 assert.ok(lista&&arquivos.length>0);
 for(const arquivo of arquivos){
  const source=read(arquivo);
  assert.ok(!/\bsb_secret_[A-Za-z0-9_-]{15,}/.test(source),arquivo+' contém possível chave de serviço');
  for(const match of source.matchAll(/\beyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g)){
   let payload;
   try{payload=JSON.parse(Buffer.from(match[1],'base64url').toString('utf8'));}catch{continue;}
   assert.notEqual(payload?.role,'service_role',arquivo+' contém JWT privilegiado');
  }
 }
});
