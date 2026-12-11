import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adaptar,contratos,gerar} from './preparar-perfis-oficial.mjs';
const f=JSON.parse(readFileSync('scripts/fixtures-perfis-oficial.json','utf8'));
test('sete contratos, escopo sem sincronização implícita',()=>{
 assert.equal(contratos.length,7);assert.ok(contratos.every(x=>!x.anon));assert.throws(()=>gerar([]));
 const s=adaptar('validar_escopo_exp',f[0].def);
 assert.ok(s.includes("NEW.loja_id IS DISTINCT FROM OLD.loja_id"));
 assert.doesNotMatch(s,/NEW\.loja_id\s*:=|lojas_funcionais/);
 assert.throws(()=>adaptar('validar_escopo_exp',''));
});
test('aplicação preserva locks, revisões, escopo, ações e auditoria',()=>{
 const s=adaptar('bigmais_exp_admin_aplicar_modelo',f[1].def);
 for(const k of ["read committed","pg_advisory_xact_lock","FOR UPDATE","FOR SHARE","md5(to_jsonb(a)::text)","alvo54(auth.uid(),p_auth_id,novas)","b.loja_id IS DISTINCT FROM a.loja_id","b.lojas_adicionais IS DISTINCT FROM a.lojas_adicionais","b.acoes IS DISTINCT FROM novas","aplicarModeloPerfilExp","bigmais_exp_salvar_tipo_acesso_dev20"])assert.ok(s.includes(k),k);
});
