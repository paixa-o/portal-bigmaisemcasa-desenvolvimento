import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {chave,validarCatalogo} from './preparar-dossie-delta.mjs';
test('inventário integral diferencia 95 novas e 18 comuns, sem aprovar publicação',()=>{
 const m=JSON.parse(readFileSync('docs/liberacao/manifesto-delta-funcoes-2026-12-11.json','utf8'));
 assert.equal(m.status,'BLOQUEADO');assert.equal(m.oficial.length,120);assert.equal(m.dev.length,215);assert.equal(m.delta.length,113);
 assert.equal(m.delta.filter(x=>x.situacao==='nova').length,95);assert.equal(m.delta.filter(x=>x.situacao==='reconciliar').length,18);
 assert.equal(new Set(m.delta.map(x=>x.assinatura)).size,113);
 const keys=new Set(m.delta.map(x=>x.assinatura));
 assert.ok(m.delta.every(x=>x.dependencias_textuais_delta.every(k=>keys.has(k)&&k!==x.assinatura)));
});
test('validação privada recusa alteração de grants, hash ou quantidade',()=>{
 const r={esquema:'teste',nome:'f',tipos:'text',retorno:'text',def:'SELECT 1',definer:false,anon:false,authenticated:false,service:false};
 r.hash=createHash('md5').update(r.def).digest('hex');const e={...r,assinatura:chave(r)};
 assert.equal(validarCatalogo([r],[e]).size,1);
 assert.throws(()=>validarCatalogo([{...r,authenticated:true}],[e]),/Catálogo divergente/);
 assert.throws(()=>validarCatalogo([{...r,def:'SELECT 2'}],[e]),/Definição adulterada/);
 assert.throws(()=>validarCatalogo([],[e]),/Quantidade/);
});
