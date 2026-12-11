import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adaptar,contratos,gerar} from './preparar-permissoes-oficial.mjs';
const f=JSON.parse(readFileSync('scripts/fixtures-permissoes-oficial.json','utf8'));
test('cinco contratos preservam grants oficiais e recusam fonte divergente',()=>{
 assert.equal(contratos.length,5);
 assert.ok(contratos.every(x=>!x.anon));
 assert.throws(()=>gerar([]));
 assert.throws(()=>adaptar('validar_acoes_admin_exp',''));
 assert.throws(()=>adaptar('funcao-inexistente',''));
});
test('catálogo e dependências sem alterar contas',()=>{
 const defs=f.map(x=>adaptar(x.nome,x.def)).join('\n');
 assert.ok(defs.includes('cardinality(v_todas)'));
 assert.ok(defs.includes('c.dependencias <@ v_acoes'));
 assert.doesNotMatch(defs,/(?:UPDATE|INSERT INTO|DELETE FROM)\s+bigmais_exp\.acessos_auth_exp/i);
});
