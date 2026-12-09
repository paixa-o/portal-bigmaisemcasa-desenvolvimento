import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL('../global/js/administracao/permissoes-colaboradores.js', import.meta.url), 'utf8'), ctx);
const grupos = vm.runInContext('gruposPermissoesColaboradores', ctx);
const alterar = vm.runInContext('portalAlterarConcessaoColaborador', ctx);
const validar = vm.runInContext('portalValidarConcessoesColaboradores', ctx);
const elegivel = vm.runInContext('portalPodeConfigurarColaborador', ctx);
const catalogo = grupos.flatMap(([, codigos]) => codigos.map(codigo => ({
  codigo, descricao: codigo, sensivel: false, dependencias: codigo === 'registrar_atestados'
    ? ['consultar_atestados', 'consultar_colaboradores'] : codigo === 'consultar_atestados' ? ['consultar_colaboradores'] : [],
})));
const dados = { revisao: '00000000-0000-0000-0000-000000000000', catalogo,
  lojas: [{id:'l9',rotulo:'Loja 9'}], concessoes: [] };
const plain = v => JSON.parse(JSON.stringify(v));

test('catálogo funcional aceita 18 ações e rejeita concessões fora do escopo', () => {
  assert.equal(validar(dados).catalogo.length,18);
  assert.throws(() => validar({...dados,concessoes:[{loja_id:'l8',codigo:'consultar_colaboradores'}]}),/inválida/);
  assert.throws(() => validar({...dados,concessoes:[{loja_id:'l9',codigo:'registrar_atestados'}]}),/inválida/);
  assert.throws(() => validar({...dados,revisao:'antiga'}),/inválida/);
});
test('dependências entram e saem em conjunto sem alterar o rascunho original', () => {
  const inicial = ['consultar_agenda'];
  const novo = alterar(catalogo,inicial,'registrar_atestados',true);
  assert.deepEqual(plain(novo),['consultar_agenda','consultar_atestados','consultar_colaboradores','registrar_atestados']);
  assert.deepEqual(plain(alterar(catalogo,novo,'consultar_colaboradores',false)),inicial);
  assert.deepEqual(inicial,['consultar_agenda']);
});
test('somente conta operacional ativa e não privilegiada é elegível', () => {
  const conta = {auth_id:'x',ativo:true,propria:false,tipo_acesso:'operacional',perfil:'atendimento',acoes:['consultar']};
  assert.equal(elegivel(conta),true);
  for(const variacao of [{ativo:false},{propria:true},{tipo_acesso:'individual'},{perfil:'admin'},{acoes:['gerenciar_usuarios']}])
    assert.equal(elegivel({...conta,...variacao}),false);
});

test('modelo sugerido valida identidade, revisão e dependências sem conceder lojas', () => {
  const validarModelo = vm.runInContext('portalValidarModeloColaboradores', ctx);
  const id = '11111111-1111-1111-1111-111111111111';
  const modelo = {id,nome:'Assistente',revisao_perfil:id,revisao:dados.revisao,catalogo,acoes:['consultar_colaboradores']};
  assert.equal(validarModelo(modelo,id).nome,'Assistente');
  assert.throws(()=>validarModelo(modelo,'outro'),/inválida/);
  assert.throws(()=>validarModelo({...modelo,acoes:['registrar_atestados']}),/inválida/);
  assert.throws(()=>validarModelo({...modelo,revisao_perfil:null}),/inválida/);
});
