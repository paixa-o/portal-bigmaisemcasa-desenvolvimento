import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { auditarEstrutura, linksCss, candidatosCss } from './auditar-estrutura.mjs';

test('inventário, ordem CSS e lista de publicação permanecem coerentes', () => {
  const resultado = auditarEstrutura(fileURLToPath(new URL('../', import.meta.url)));
  assert.deepEqual(resultado.erros, []);
});

test('links CSS preservam ordem e mídia, ignorando somente cache/query', () => {
  assert.deepEqual(linksCss('<link href="a.css?v=1" rel="stylesheet" media="screen"><link rel="stylesheet" href="b.css#x"><link rel="icon" href="c.css">'), [
    {href:'a.css',media:'screen'}, {href:'b.css',media:'all'}
  ]);
});

test('triagem sinaliza duplicatas sem reescrever estilos ou confundir corpos diferentes', () => {
  const source = '.x {\n color:red;\n}\n@media print {\n .x {\n color:red;\n }\n}\n.x {\n color:blue;\n}\n';
  const candidatos = candidatosCss(source);
  assert.equal(candidatos.length,1);
  assert.equal(candidatos[0].seletor,'.x');
  assert.equal(candidatos[0].linhas.length,2);
});
