import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACOES_PRODUCAO, criarPoliticaProducao, dependenciasProducaoValidas } from '../producao/permissoes.mjs';

const contexto = (acoes = [], extras = {}) => ({
  ativo: true, sessaoValida: true, tipo_acesso: 'operacional',
  perfil: 'atendimento', escopo_global: false,
  lojas: [{ id: 'loja-a' }], acoes, ...extras,
});
const todas = Object.keys(ACOES_PRODUCAO);
const abas = {
  departamentos: 'consultar_separacao_producao',
  designacoes: 'consultar_designacoes_producao',
  mapas: 'emitir_mapas_producao',
  relatorio: 'consultar_relatorios_producao',
  painel: 'consultar_pedidos_producao',
  importacao: 'importar_pedidos_producao',
};
test('perfis operacionais recebem apenas as abas das ações concedidas', () => {
  let combinacoes = 0;
  for (let mask = 0; mask < 2 ** todas.length; mask++) {
    const acoes = todas.filter((_, i) => mask & (1 << i));
    const p = criarPoliticaProducao(contexto(acoes));
    const esperado = dependenciasProducaoValidas(acoes)
      ? Object.keys(abas).filter((a) => acoes.includes(abas[a])) : [];
    assert.deepEqual(p.abasVisiveis(), esperado);
    combinacoes++;
  }
  assert.equal(combinacoes, 256);
});
test('consulta não concede designação, conferência, importação nem habilitação', () => {
  const p = criarPoliticaProducao(contexto(['consultar_separacao_producao','consultar_designacoes_producao']));
  for (const op of ['designar','cancelar_designacao','complementar_designacao','conferir_retirada','confirmar','habilitar_separador'])
    assert.equal(p.podeExecutar(op,['loja-a']),false,op);
  assert.equal(p.podeExecutar('consultar_designacoes',['loja-a']),true);
});
test('ações de gravação exigem dependências; permissões duplicadas ou inválidas são rejeitadas', () => {
  for (const a of [['gerenciar_designacoes_producao'],['conferir_retiradas_producao'],['emitir_mapas_producao','emitir_mapas_producao'],[null]])
    assert.equal(dependenciasProducaoValidas(a),false);
  const p=criarPoliticaProducao(contexto(todas));
  for (const op of ['designar','cancelar_designacao','complementar_designacao','conferir_retirada'])
    assert.equal(p.podeExecutar(op,['loja-a']),true,op);
});
test('escopo de loja restringe todo o lote, sem aceitar curinga ou alvo ausente', () => {
  const p=criarPoliticaProducao(contexto(todas,{lojas:[{id:'loja-a'},{id:'loja-b'}]}));
  for (const op of ['painel','detalhe','gerar_mapas','consultar_relatorio','designar','confirmar','historico','conferir_retirada']) {
    assert.equal(p.podeExecutar(op,['loja-a','loja-b']),true,op);
    for (const alvo of [[],null,undefined,['loja-c'],['loja-a','loja-c'],['*']])
      assert.equal(p.podeExecutar(op,alvo),false,op);
  }
  assert.equal(p.podeExecutar('coletor_listar',['loja-a']),false);
  assert.equal(p.podeExecutar('op_desconhecida',['loja-a']),false);
});
test('separador individual, cadastro inativo e sessão inválida não recebem acesso à Central', () => {
  for(const extras of [{tipo_acesso:'individual'},{ativo:false},{sessaoValida:false},{lojas:[]},{lojas:[{id:'loja-a'},{id:'loja-a'}]},{perfil:'admin'},{tipo_acesso:'admin'}]){
    const p=criarPoliticaProducao(contexto(todas,extras));
    assert.deepEqual(p.abasVisiveis(),[]);
    assert.equal(p.podeExecutar('designar',['loja-a']),false);
  }
});
test('administrador protegido mantém acesso e não há elevação por escopo global', () => {
  const p=criarPoliticaProducao(contexto(['gerenciar_usuarios'],{tipo_acesso:'admin',perfil:'admin',escopo_global:true}));
  assert.deepEqual(p.abasVisiveis(),Object.keys(abas));
  assert.equal(p.podeExecutar('habilitar_separador',['loja-a']),true);
  assert.equal(p.podeExecutar('habilitar_separador',['loja-b']),false);
  const delegado=criarPoliticaProducao(contexto(todas,{escopo_global:true}));
  assert.equal(delegado.podeExecutar('habilitar_separador',['loja-a']),false);
  const impostor=criarPoliticaProducao(contexto(['gerenciar_usuarios',...todas],{escopo_global:true}));
  assert.deepEqual(impostor.abasVisiveis(),[]);
});
test('mapas e relatórios não implicam acesso a pedidos ou importação', () => {
  const p=criarPoliticaProducao(contexto(['emitir_mapas_producao','consultar_relatorios_producao']));
  assert.deepEqual(p.abasVisiveis(),['mapas','relatorio']);
  assert.equal(p.podeExecutar('gerar_mapas',['loja-a']),true);
  assert.equal(p.podeExecutar('consultar_relatorio',['loja-a']),true);
  assert.equal(p.podeExecutar('detalhe',['loja-a']),false);
  assert.equal(p.podeExecutar('previa',['loja-a']),false);
});

test('painel mantém calendário; separação usa atalhos de previsão dos três dias',()=>{
  const painel=readFileSync(new URL('../producao/painel-ui.mjs',import.meta.url),'utf8');
  assert.match(painel,/campo\('inicio', 'Previsão inicial \(opcional\)', 'date'\)/);
  assert.match(painel,/campo\('fim', 'Previsão final \(opcional\)', 'date'\)/);
  assert.match(painel,/fs\.inicio\.value = '';\s*fs\.fim\.value = '';/);
  const fonte=readFileSync(new URL('../producao/departamentos-ui.mjs',import.meta.url),'utf8');
  assert.match(fonte,/let periodoSelecionado = 'hoje'/);
  assert.match(fonte,/const limpar = bot\('Limpar filtros',[\s\S]*?periodoSelecionado = 'todos'/);
  assert.doesNotMatch(fonte,/campo\('(inicio|fim)',/);
  for(const rotulo of ['Ontem','Hoje','Amanhã','Todos os 3 dias']) assert.ok(fonte.includes(rotulo));
  assert.match(fonte,/aria-pressed/);
});
