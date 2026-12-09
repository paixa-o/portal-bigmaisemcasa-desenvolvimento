import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const novo = vm.createContext({});
vm.runInContext(readFileSync(new URL('../global/js/administracao/regras-acesso.js', import.meta.url), 'utf8'), novo);
const antigo = vm.createContext({});
// Referência congelada do controlador anterior (ece96dd).
vm.runInContext("function contextoValido(d){\n const fail=reason=>{throw Error('Contexto de acesso inválido (55): '+reason+'.');};\n if(!d||typeof d!=='object'||Array.isArray(d))fail('resposta da API não é um objeto');\n if(!['admin','atendimento','financeiro'].includes(d.perfil))fail('perfil não reconhecido');\n if(!Array.isArray(d.acoes))fail('lista de permissões ausente');\n if(d.acoes.some(x=>typeof x!=='string'||!acKeys.includes(x)))fail('permissão não reconhecida nesta versão');\n if(new Set(d.acoes).size!==d.acoes.length)fail('permissões duplicadas');\n if(typeof d.escopo_global!=='boolean')fail('escopo global ausente; confira a função de contexto do SQL 46');\n if(!Array.isArray(d.lojas)||d.lojas.some(l=>!l||typeof l.id!=='string'||!l.id.trim()||typeof l.rotulo!=='string'||!l.rotulo.trim()))fail('lista de lojas inválida');\n if(new Set(d.lojas.map(l=>l.id)).size!==d.lojas.length||new Set(d.lojas.map(l=>l.rotulo)).size!==d.lojas.length)fail('lojas duplicadas');\n return {...d,gerenciar:d.perfil==='admin'&&d.acoes.includes('gerenciar_usuarios')};\n}\nfunction acValidate(d){const uid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x), validActions=a=>Array.isArray(a)&&a.every(x=>acKeys.includes(x))&&new Set(a).size===a.length;if(!d||!['contas','pendentes','lojas','perfis'].every(k=>Array.isArray(d[k]))||d.contas.some(r=>!uid(r.auth_id)||typeof r.nome!=='string'||typeof r.email!=='string'||!Object.hasOwn(acNames,r.perfil)||!['individual','operacional','admin'].includes(r.tipo_acesso)||typeof r.ativo!=='boolean'||typeof r.propria!=='boolean'||!validActions(r.acoes)||!Array.isArray(r.lojas_adicionais)||r.lojas_adicionais.some(x=>typeof x!=='string'||x===r.loja_id)||new Set(r.lojas_adicionais).size!==r.lojas_adicionais.length||!/^[a-f0-9]{32}$/.test(r.revisao||''))||d.pendentes.some(r=>!uid(r.auth_id)||typeof r.email!=='string')||d.lojas.some(r=>typeof r.id!=='string'||typeof r.rotulo!=='string')||d.perfis.length!==3||d.perfis.some(r=>!Object.hasOwn(acNames,r.id)||!validActions(r.acoes))||new Set(d.perfis.map(r=>r.id)).size!==3)throw Error('Resposta de acessos inválida. Confira o SQL 38.');return d;}\nfunction modelValidate(d){if(!d||!Array.isArray(d.modelos)||!Array.isArray(d.catalogo)||d.catalogo.length!==31||new Set(d.catalogo.map(x=>x.codigo)).size!==31||d.catalogo.some(x=>!x||typeof x.codigo!=='string'||typeof x.modulo!=='string'||typeof x.descricao!=='string'||!['existente','reservada'].includes(x.estado))||d.modelos.some(x=>!modelUuid(x.id)||!modelUuid(x.revisao)||typeof x.nome!=='string'||!['atendimento','financeiro'].includes(x.base)||typeof x.ativo!=='boolean'||!Array.isArray(x.acoes)||x.acoes.some(k=>!acKeys.includes(k)||acPriv.includes(k))||new Set(x.acoes).size!==x.acoes.length))throw Error('Resposta de perfis inválida. Confira SQL 44.');return d;}\nfunction adminDeps54(prefix,admin){const e=$(prefix+'consultar_usuarios');if(!e)return;const dep=adminKeys54.slice(1).some(k=>$(prefix+k)?.checked);if(dep||admin)e.checked=true;e.disabled=admin||dep||!acGrant54('consultar_usuarios');}\nfunction cadPermissionDeps(prefix,admin){for(const [main,children] of [['consultar_lojas',['cadastrar_lojas','editar_lojas']],['consultar_entregadores',['cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas']]]){const root=$(prefix+main);if(!root)continue;const dep=children.some(k=>$(prefix+k)?.checked);if(dep)root.checked=true;root.disabled=admin||dep;}}\nfunction solDeps48(prefix,admin){const root=$(prefix+'consultar');if(!root)return;const dep=['criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro'].some(k=>$(prefix+k)?.checked);if(dep||admin)root.checked=true;root.disabled=admin||dep;}", antigo);
const call = (ctx, nome, ...args) => vm.runInContext(nome, ctx)(...args);
const resultado = (f) => { try { return { ok: true, valor: f() }; } catch (e) { return { ok: false, erro: e.message }; } };
const igual = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const keys = ['consultar', 'criar_estorno', 'gerenciar_usuarios'];
const perfis = { admin: 'Administrador', atendimento: 'Operacional', financeiro: 'Financeiro' };
const priv = ['gerenciar_usuarios'];
const uuid = (x) => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
Object.assign(antigo, { acKeys: keys, acNames: perfis, acPriv: priv, modelUuid: uuid });
const id = '12345678-1234-1234-1234-123456789abc';

test('contexto de acesso: campos obrigatórios, duplicidades e escopo', () => {
  const d = { perfil: 'atendimento', acoes: ['consultar'], escopo_global: false, lojas: [{ id: '1', rotulo: 'Loja 1' }] };
  for (const v of [null, [], {}, d, { ...d, perfil: 'admin', acoes: priv }, { ...d, perfil: 'financeiro' }, { ...d, perfil: 'invalido' }, { ...d, acoes: null }, { ...d, acoes: ['desconhecida'] }, { ...d, acoes: ['consultar', 'consultar'] }, { ...d, escopo_global: null }, { ...d, lojas: null }, { ...d, lojas: [null] }, { ...d, lojas: [{ id: '', rotulo: 'Loja' }] }, { ...d, lojas: [...d.lojas, ...d.lojas] }, { ...d, lojas: [...d.lojas, { id: '2', rotulo: 'Loja 1' }] }]) {
    igual(resultado(() => call(novo, 'portalValidarContextoAcesso', v, keys)), resultado(() => call(antigo, 'contextoValido', v)));
  }
});

test('contrato de contas mantém validações, perfis e lojas adicionais', () => {
  const r = { auth_id: id, nome: 'Teste', email: 'teste@example.invalid', perfil: 'atendimento', tipo_acesso: 'operacional', ativo: true, propria: false, acoes: ['consultar'], loja_id: '1', lojas_adicionais: ['2'], revisao: 'a'.repeat(32) };
  const d = { contas: [r], pendentes: [{ auth_id: id, email: r.email }], lojas: [{ id: '1', rotulo: 'Loja 1' }], perfis: Object.keys(perfis).map(id => ({ id, acoes: [] })) };
  const alteracoes = [{ auth_id: 'x' }, { nome: null }, { email: null }, { perfil: 'x' }, { tipo_acesso: 'x' }, { ativo: 'true' }, { propria: null }, { acoes: null }, { acoes: ['x'] }, { acoes: ['consultar', 'consultar'] }, { lojas_adicionais: null }, { lojas_adicionais: ['1'] }, { lojas_adicionais: ['2','2'] }, { revisao: 'x' }];
  for (const v of [null, {}, d, { ...d, contas: [] }, { ...d, pendentes: [{ auth_id: 'x' }] }, { ...d, lojas: [{ id: 1 }] }, { ...d, perfis: [] }, { ...d, perfis: [d.perfis[0], d.perfis[0], d.perfis[2]] }, ...alteracoes.map(a => ({ ...d, contas: [{ ...r, ...a }] }))]) {
    igual(resultado(() => call(novo, 'portalValidarContasAcesso', v, keys, perfis)), resultado(() => call(antigo, 'acValidate', v)));
  }
});

test('contrato de modelos mantém restrições de catálogo e ações protegidas', () => {
  const r = { id, revisao: id, nome: 'Modelo', base: 'atendimento', ativo: true, acoes: ['consultar'] };
  const d = { modelos: [r], catalogo: Array.from({ length: 31 }, (_, i) => ({ codigo: 'p' + i, modulo: 'Teste', descricao: 'Teste', estado: 'existente' })) };
  const alteracoes = [{ id: 'x' }, { revisao: 'x' }, { nome: null }, { base: 'admin' }, { ativo: 1 }, { acoes: null }, { acoes: priv }, { acoes: ['x'] }, { acoes: ['consultar','consultar'] }];
  for (const v of [null, {}, d, { ...d, modelos: [] }, { ...d, catalogo: d.catalogo.slice(1) }, { ...d, catalogo: [d.catalogo[1], ...d.catalogo.slice(1)] }, { ...d, catalogo: [{ ...d.catalogo[0], estado: 'x' }, ...d.catalogo.slice(1)] }, ...alteracoes.map(a => ({ ...d, modelos: [{ ...r, ...a }] }))]) {
    igual(resultado(() => call(novo, 'portalValidarModelosAcesso', v, keys, priv, uuid)), resultado(() => call(antigo, 'modelValidate', v)));
  }
});

const adminKeys = ['consultar_usuarios', 'cadastrar_usuarios', 'editar_usuarios', 'inativar_usuarios', 'redefinir_senhas', 'gerenciar_perfis'];
antigo.adminKeys54 = adminKeys;
const grupos = [
  ['adminDeps54', 'portalDependenciasAdministrativas', adminKeys],
  ['cadPermissionDeps', 'portalDependenciasCadastros', ['consultar_lojas','cadastrar_lojas','editar_lojas','consultar_entregadores','cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas']],
  ['solDeps48', 'portalDependenciasSolicitacoes', ['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro']]
];
for (const [anterior, atual, campos] of grupos) {
  test('equivalência de dependências: ' + atual, () => {
    for (const prefix of ['acP_', 'modP_', 'novoP7_']) for (const admin of [false,true]) for (const grant of [false,true]) for (const mask of [0, (1 << campos.length)-1, ...campos.map((_,i)=>1<<i)]) for (const ausente of [null, ...campos]) {
      const montar = () => Object.fromEntries(campos.filter(k=>k!==ausente).map(k=>[prefix+k,{ checked: Boolean(mask & (1<<campos.indexOf(k))), disabled: true }]));
      const a = montar(), b = montar();
      antigo.$ = k=>a[k];
      antigo.acGrant54 = ()=>grant;
      call(antigo, anterior, prefix, admin);
      call(novo, atual, prefix, admin, k=>b[k], adminKeys, ()=>grant);
      igual(b,a);
    }
  });
}

test('catálogo de leitura depende de marcador explícito e não amplia acessos por padrão',()=>{
 const base=[['Base',[['consultar','Consultar']]]];
 const d={producao_catalogo:'leitura-v2',acoes:['emitir_mapas_producao','consultar_pedidos_producao']};
 const grupos=call(novo,'portalGruposProducao',base,d);
 assert.equal(grupos.length,2);
 assert.equal(grupos[1][1].length,5);
 assert.equal(JSON.stringify(call(novo,'portalAbasProducaoAutorizadas',d,false)),JSON.stringify(['mapas','painel']));
 assert.equal(JSON.stringify(call(novo,'portalAbasProducaoAutorizadas',{acoes:d.acoes},false)),'[]');
 assert.equal(call(novo,'portalAbasProducaoAutorizadas',null,true).length,6);
 assert.equal(call(novo,'portalGruposProducao',base,{producao_catalogo:'desconhecido'}),base);
 const catalogo=Array.from({length:36},(_,i)=>({codigo:'a'+i,modulo:'Teste',descricao:'Teste',estado:'existente'}));
 const ks=catalogo.map(x=>x.codigo);
 assert.doesNotThrow(()=>call(novo,'portalValidarModelosAcesso',{modelos:[],catalogo},ks,[],uuid,36));
 assert.throws(()=>call(novo,'portalValidarModelosAcesso',{modelos:[],catalogo:catalogo.slice(1)},ks,[],uuid,36));
 assert.throws(()=>call(novo,'portalValidarModelosAcesso',{modelos:[],catalogo:[...catalogo.slice(1),{...catalogo[0],codigo:'intrusa'}]},ks,[],uuid,36));
});

test('gestão distingue consulta, gerenciamento e conferência sem liberar importação',()=>{
 const base=[['Base',[['consultar','Consultar']]]],marca='gestao-v2';
 const gestor=['consultar_separacao_producao','consultar_designacoes_producao','gerenciar_designacoes_producao'];
 const conferente=['consultar_designacoes_producao','conferir_retiradas_producao'];
 const d=acoes=>({producao_catalogo:marca,acoes});
 const ops=(acoes,aba)=>JSON.stringify(call(novo,'portalProducaoOperacoesDelegadas',d(acoes),aba));
 assert.equal(call(novo,'portalGruposProducao',base,d(gestor))[1][1].length,7);
 assert.equal(ops(gestor,'departamentos'),'["designar"]');
 assert.equal(ops(gestor,'designacoes'),'["cancelar_designacao","complementar_designacao"]');
 assert.equal(ops(conferente,'designacoes'),'["conferir_retirada"]');
 assert.equal(ops(['gerenciar_designacoes_producao'],'departamentos'),'[]');
 assert.equal(ops(['conferir_retiradas_producao'],'designacoes'),'[]');
 for(const aba of ['mapas','relatorio','painel','importacao'])assert.equal(ops([...gestor,...conferente,'importar_pedidos_producao'],aba),'[]');
 assert.equal(JSON.stringify(call(novo,'portalProducaoOperacoesDelegadas',{producao_catalogo:'leitura-v2',acoes:gestor},'departamentos')),'[]');
});

test('catálogo completo acrescenta somente importação com permissão explícita',()=>{
 const base=[['Base',[['consultar','Consultar']]]];
 const d={producao_catalogo:'completo-v2',acoes:['importar_pedidos_producao']};
 assert.equal(call(novo,'portalGruposProducao',base,d)[1][1].length,8);
 assert.equal(JSON.stringify(call(novo,'portalAbasProducaoAutorizadas',d,false)),'["importacao"]');
 assert.equal(JSON.stringify(call(novo,'portalProducaoOperacoesDelegadas',d,'importacao')),'["previa","confirmar","historico"]');
 for(const aba of ['departamentos','designacoes','mapas','relatorio','painel'])assert.equal(JSON.stringify(call(novo,'portalProducaoOperacoesDelegadas',d,aba)),'[]');
 for(const x of [{...d,acoes:[]},{...d,producao_catalogo:'gestao-v2'},{...d,producao_catalogo:'leitura-v2'}]){
  assert.equal(JSON.stringify(call(novo,'portalProducaoOperacoesDelegadas',x,'importacao')),'[]');
  assert.ok(!call(novo,'portalAbasProducaoAutorizadas',x,false).includes('importacao'));
 }
 assert.equal(JSON.stringify(call(novo,'portalProducaoOperacoesDelegadas',{...d,acoes:['consultar_designacoes_producao','conferir_retiradas_producao']},'designacoes')),'["conferir_retirada"]');
});


test('catálogo de colaboradores só amplia os grupos após contrato explícito do servidor', () => {
  const grupos = vm.runInContext('portalGruposColaboradores', novo);
  const base = [['Existente', [['consultar', 'Consultar']]]];
  for (const contexto of [{}, {colaboradores_catalogo:'pendente'}, {colaboradores_catalogo:true}])
    assert.equal(grupos(base,contexto),base);
  const integrado = grupos(base,{colaboradores_catalogo:'unificado-v1'});
  const chaves = integrado.flatMap(([,acoes])=>acoes.map(([codigo])=>codigo));
  assert.equal(chaves.length,19);
  assert.equal(new Set(chaves).size,19);
  assert.equal(integrado[0],base[0]);
  assert.ok(chaves.includes('consultar_atestados'));
  assert.ok(chaves.includes('gerenciar_eventos'));
});
test('dependências de colaboradores são adicionadas no formulário único sem alterar outras permissões',()=>{
  const deps = vm.runInContext('portalDependenciasColaboradores',novo);
  const catalogo=vm.runInContext('portalCatalogoColaboradores',novo);
  const campos=new Map(catalogo.flatMap(([,acoes])=>acoes.map(([k])=>['acP_'+k,{checked:false,disabled:false}])));
  campos.get('acP_registrar_atestados').checked=true;
  deps('acP_',false,id=>campos.get(id),()=>true);
  assert.equal(campos.get('acP_consultar_atestados').checked,true);
  assert.equal(campos.get('acP_consultar_colaboradores').disabled,true);
  assert.equal(campos.get('acP_consultar_advertencias').checked,false);
  deps('modP_',false,()=>undefined,()=>true);
});
test('dependência que não pode ser concedida bloqueia a nova ação',()=>{
  const deps=vm.runInContext('portalDependenciasColaboradores',novo);
  const campos=new Map([['acP_consultar_colaboradores',{checked:false,disabled:true}],['acP_editar_colaboradores',{checked:true,disabled:false}]]);
  deps('acP_',false,id=>campos.get(id),k=>k==='editar_colaboradores');
  assert.equal(campos.get('acP_editar_colaboradores').checked,false);
  assert.equal(campos.get('acP_editar_colaboradores').disabled,true);
  assert.equal(campos.get('acP_consultar_colaboradores').checked,false);
});
