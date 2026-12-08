import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { auditarEstrutura, linksCss, candidatosCss, blocosCss } from './auditar-estrutura.mjs';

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

test('triagem distingue contexto de mídia e blocos realmente idênticos', () => {
  const source = '@media screen { .x { color:red; } }\n@media print { .x { color:red; } }\n';
  const [g] = candidatosCss(source);
  assert.equal(g.mesmoContexto,false);
  assert.deepEqual(g.ocorrencias.map(x=>x.contexto),[['@media screen'],['@media print']]);
  const [h] = candidatosCss('@media screen { .x { color:red; } }\n@media screen { .x { color:red; } }');
  assert.equal(h.mesmoContexto,true);
});
test('chaves em strings, comentários e funções não delimitam blocos', () => {
  const source = '.a { content:"}"; /* { */ background:url("a{b"); }\n.b { color:red; }';
  const blocos = blocosCss(source);
  assert.equal(blocos.length,2);
  assert.equal(blocos[0].seletor,'.a');
  assert.equal(blocos[1].seletor,'.b');
});
