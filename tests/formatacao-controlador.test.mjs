import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

// Referências do candidato integral aprovado no diagnóstico 48181698619.
// Atualizar conscientemente se uma dessas funções for modificada.
const referencias = {
  "page": "e8335b4afee4765ad80921c97ecf7a46697a4e1e78c164c90cb0f51dbfea0e6a",
  "runQuery": "e59bc70fd499105f5ce914ee8bc5f9c206b8698d330f5a8676e92c58d62c724e",
  "minPage": "ae315b3ebb1d5e740c3cc01c2c1856220c2ef0e961310cba773155a9c5b0e2ac",
  "entQuery": "e05cdbeffc598ce557376f0fc82fc5eda8f5cda3d5c248185b055fb3a54cc694",
  "refreshAfterWrite": "0b1021855eebf90735728a5e0afae0349c1cabc5afd637c4fad1f579b583f652",
  "updateNewFields": "34a0061db0eef99d10d5777ea9a85363d3e1182e8c9abc18bb418ab60373475a"
};
const source = readFileSync(new URL('../global/js/portal-supabase.js', import.meta.url), 'utf8');
test('controlador completo possui sintaxe JavaScript válida', () => {
  new vm.Script(source);
});
test('seis fluxos formatados preservam a referência integral aprovada', () => {
  for (const [nome, hash] of Object.entries(referencias)) {
    const re = new RegExp('^(?:async )?function ' + nome + '\\(', 'm');
    const match = re.exec(source);
    assert.ok(match, nome);
    const fim = source.indexOf('\n}', match.index);
    assert.ok(fim > match.index, nome);
    const atual = source.slice(match.index, fim + 2);
    assert.equal(createHash('sha256').update(atual).digest('hex'), hash, nome);
  }
});
