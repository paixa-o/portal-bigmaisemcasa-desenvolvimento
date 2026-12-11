import test from 'node:test';
import assert from 'node:assert/strict';
import {adaptar,gerar} from './preparar-identidade-oficial.mjs';
import {readFileSync} from 'node:fs';
const f=JSON.parse(readFileSync('scripts/fixtures-identidade-oficial.json','utf8'));
test('login conserva prefixo oficial e impede fallback operacional inativo',()=>{
 const old=f.find(x=>x.nome==='bigmais_exp_resolver_login_servidor').def;
 const next=adaptar('bigmais_exp_resolver_login_servidor',old);
 assert.equal(next.split(" IF v_email IS NULL")[0],old.split(" IF v_email IS NULL")[0]);
 assert.ok(next.includes("a.tipo_acesso IS DISTINCT FROM 'individual'"));
 assert.ok(next.includes("e.status IS DISTINCT FROM 'Ativo'"));
 assert.throws(()=>adaptar('bigmais_exp_resolver_login_servidor',old.replace("v_login='admin'","false")),/Guarda/);
 assert.throws(()=>gerar([]));
});
test('identidade de entregas preserva vínculo ativo e bloqueio operacional',()=>{
 const old=f.find(x=>x.nome==='identidade_entrega48').def;
 const next=adaptar('identidade_entrega48',old);
 assert.ok(next.includes("v.ativo AND e.status='Ativo'"));
 assert.ok(next.includes("a.tipo_acesso IS DISTINCT FROM 'individual' AND NOT a.ativo"));
 assert.throws(()=>adaptar('identidade_entrega48',old.replace('v.ativo AND (','v.ativo OR (')),/divergente/);
});
