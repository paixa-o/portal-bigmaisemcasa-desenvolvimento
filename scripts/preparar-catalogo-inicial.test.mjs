import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preparar} from './preparar-catalogo-inicial.mjs';
const m=JSON.parse(readFileSync('docs/liberacao/catalogo-inicial-oficial-2026-12-11.json','utf8'));
test('catálogo acrescenta 26 ações, não atribui permissões',()=>{
 const s=preparar(m);
 assert.doesNotMatch(s,/(?:UPDATE|INSERT INTO|DELETE FROM)\s+bigmais_exp\.(?:acessos_auth_exp|modelos_perfil_exp)/i);
 assert.ok(s.includes("catalogo_permissoes_exp(codigo,modulo,descricao,escopo,estado,dependencias,sensivel)"));
 assert.throws(()=>preparar({...m,novas:m.novas.slice(1)}));
 const n=structuredClone(m);n.novas[0].dependencias=['inexistente'];assert.throws(()=>preparar(n));
});
test('cargos sem identidades fixas, mantendo nome de cadastro',()=>{
 const s=preparar(m);
 assert.ok(s.includes("lower(btrim(e.cargo_profissional))=lower(c.nome)"));
 assert.ok(s.includes("e.cargo_id IS NULL"));
 assert.doesNotMatch(s,/SET cargo_profissional\s*=/i);
 assert.ok(s.includes("'base',nome,descricao,ativo"));
});
