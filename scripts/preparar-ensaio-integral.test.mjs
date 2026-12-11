import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preservar,plano,compor} from './preparar-ensaio-integral.mjs';
import * as identidade from './preparar-identidade-oficial.mjs';
import * as permissoes from './preparar-permissoes-oficial.mjs';
import * as perfis from './preparar-perfis-oficial.mjs';
import {alvos as origem} from './preparar-origem-oficial.mjs';
import {adicionais} from './preparar-producao-oficial.mjs';
const m=JSON.parse(readFileSync('docs/liberacao/manifesto-delta-funcoes-2026-12-11.json','utf8'));
const o=JSON.parse(readFileSync('docs/liberacao/objetos-ensaio-integral-2026-12-11.json','utf8'));
test('todas as 18 diferenças comuns têm tratamento explícito',()=>{
 const names=[...identidade.contratos,...permissoes.contratos,...perfis.contratos].map(x=>x.nome);
 assert.equal(names.length,14);assert.equal(new Set(names).size,14);
 assert.equal(preservar.size,4);
 const changed=m.delta.filter(x=>x.situacao==='reconciliar').map(x=>m.oficial.find(y=>y.assinatura===x.assinatura).nome);
 assert.equal(changed.length,18);
 assert.deepEqual(new Set(changed),new Set([...names,...preservar]));
});
test('inventário abrange novas funções, view e oito gatilhos, sem permitir catálogo parcial',()=>{
 assert.equal(m.delta.filter(x=>x.situacao==='nova').length,95);
 assert.equal(origem.length+adicionais.length,13);
 assert.equal(o.gatilhos.length,8);
 assert.match(o.viewHash,/^[0-9a-f]{32}$/);
 assert.throws(()=>plano(m,[],[]));
 assert.throws(()=>compor({m,oficial:[],dev:[],view:{def:'adulterada'},objetos:o}));
});
