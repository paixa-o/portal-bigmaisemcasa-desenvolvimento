import test from 'node:test';
import assert from 'node:assert/strict';
import { preparar, aplicar, reconciliar, projetarFila } from './offline.mjs';
const criarItem = (id, extra = {}) => ({
  designacao_id: '10',
  item_id: id,
  sku: 'SKU' + id,
  pedido_id: '100',
  unidade_designada: 'UN',
  quantidade_designada: 2,
  quantidade_separada: null,
  situacao_separacao: 'EM_SEPARACAO',
  iniciado_coletor_em: '2026-12-08',
  iniciado_em: '2026-12-08',
  revisao_execucao: 0,
  ...extra,
});
const baixa = (rs, id, q = '2') =>
  preparar(
    rs,
    'coletor_baixar',
    { designacao_id: '10', item_id: id, quantidade: q, motivo: '', sugestao: '' },
    null,
    'baixa-' + id
  );
const a = criarItem('1'),
  b = criarItem('2'),
  base = [a, b],
  e1 = baixa(base, '1'),
  e2 = baixa(aplicar(base, e1), '2'),
  confirmada = aplicar(base, e1);
test('fila normal projeta ambas as baixas', () => {
  const p = projetarFila({ base, fila: [e1, e2] });
  assert.equal(p.conflito, null);
  assert.deepEqual(
    p.itens.map((i) => i.quantidade_separada),
    ['2', '2']
  );
});
test('item posterior ausente não impede confirmar o primeiro', () => {
  const estado = { base: [confirmada[0]], fila: [e2] };
  const p = projetarFila(estado);
  assert.equal(p.conflito, e2);
  assert.equal(p.itens.length, 1);
  assert.equal(p.itens[0].quantidade_separada, '2');
  assert.equal(estado.fila.length, 1);
});
test('quantidade alterada não é sobreposta por baixa antiga', () => {
  const alterado = { ...b, quantidade_designada: 3 };
  const p = projetarFila({ base: [confirmada[0], alterado], fila: [e2] });
  assert.equal(p.conflito, e2);
  assert.equal(p.itens[1], alterado);
});
test('resposta perdida é reconhecida sem repetir a baixa', () => {
  const p = projetarFila({ base: confirmada, fila: [e1, e2] });
  assert.equal(reconciliar(confirmada, e1), 'aplicado');
  assert.equal(p.conflito, null);
  assert.equal(p.itens[0], confirmada[0]);
  assert.equal(p.itens[1].quantidade_separada, '2');
});
test('peso superior e revisão da origem preservam registro físico', () => {
  const kg = criarItem('3', { unidade_designada: 'KG', quantidade_designada: 1 });
  const e = baixa([kg], '3', '1.350');
  const rev = { ...kg, situacao_separacao: 'REVISAR', qtd_origem: 0.8 };
  const p = projetarFila({ base: [rev], fila: [e] });
  assert.equal(p.conflito, null);
  assert.equal(p.itens[0].situacao_separacao, 'REVISAR');
  assert.equal(p.itens[0].estado_fisico_local, 'SEPARADO');
  assert.equal(p.itens[0].quantidade_separada, '1.350');
});
test('finalização só é projetada quando todas as assinaturas correspondem', () => {
  const feitas = aplicar(confirmada, e2);
  const fim = preparar(feitas, 'coletor_finalizar', { designacao_id: '10' }, null, 'fim');
  assert.equal(projetarFila({ base: feitas, fila: [fim] }).itens[0].finalizacao_pendente, true);
  const p = projetarFila({ base: [feitas[0]], fila: [fim] });
  assert.equal(p.conflito, fim);
  assert.equal(p.itens[0].finalizacao_pendente, undefined);
});
test('correção conflitante não avança revisão ou sobrepõe baixa', () => {
  const e = preparar(
    confirmada,
    'coletor_corrigir',
    {
      designacao_id: '10',
      item_id: '1',
      quantidade: '1',
      motivo: 'Falta',
      sugestao: '',
      revisao: '0',
    },
    null,
    'correcao'
  );
  const diferente = { ...confirmada[0], revisao_execucao: 1 };
  const p = projetarFila({ base: [diferente, b], fila: [e] });
  assert.equal(p.conflito, e);
  assert.equal(p.itens[0], diferente);
});
