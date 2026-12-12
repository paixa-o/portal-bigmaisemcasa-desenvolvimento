import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const dependencias = ler('../global/js/administracao/regras-acesso.js');
const novo = vm.createContext({});
const antigo = vm.createContext({});
vm.runInContext(dependencias + '\n' + ler('../global/js/administracao/formularios-acesso.js'), novo);
// Referência congelada das regras anteriores (8a2798d).
vm.runInContext(dependencias + '\n' + "function modelRules(){cadPermissionDeps('modP_',false);solDeps48('modP_',false);const dependent=acDep.some(k=>$('modP_'+k)?.checked);const ent=$('modP_consultar_entregas');if(ent){if(dependent)ent.checked=true;ent.disabled=dependent;}adminDeps54('modP_',false);for(const k of acKeys){const e=$('modP_'+k);if(e&&!acGrant54(k))e.disabled=true;}}\nfunction regrasContaDev7(){\n const m=conta48Modelos.find(x=>x.id===$('conta46Perfil').value);\n for(const k of acKeys){const cb=$('novoP7_'+k);if(!cb)continue;cb.disabled=acPriv.includes(k)||!acGrant54(k)||!!m?.acoes.includes(k);if(m?.acoes.includes(k))cb.checked=true;cb.closest('label').classList.toggle('permissao-base-dev7',!!m?.acoes.includes(k));}\n solDeps48('novoP7_',false);cadPermissionDeps('novoP7_',false);adminDeps54('novoP7_',false);\n if(acDep.some(k=>$('novoP7_'+k)?.checked)){const cb=$('novoP7_consultar_entregas');if(cb){cb.checked=true;cb.disabled=true;}}\n // Dependencies must not inadvertently unlock permissions inherited from a model.\n for(const k of acKeys){const cb=$('novoP7_'+k);if(cb&&(acPriv.includes(k)||!acGrant54(k)||m?.acoes.includes(k)))cb.disabled=true;}\n}\nfunction acSelected(){return acKeys.filter(k=>$('acP_'+k)?.checked);}\nfunction modelSelected(){return acKeys.filter(k=>$('modP_'+k)?.checked);}\nfunction contaAcoesDev7(){return acKeys.filter(k=>$('novoP7_'+k)?.checked);}\nfunction solDeps48(prefix, admin) {\n  portalDependenciasSolicitacoes(prefix, admin, $);\n}\nfunction cadPermissionDeps(prefix, admin) {\n  portalDependenciasCadastros(prefix, admin, $);\n}\nfunction adminDeps54(prefix, admin) {\n  portalDependenciasAdministrativas(prefix, admin, $, adminKeys54, acGrant54);\n}\nfunction regrasContaExistenteAnterior(admin,edit){for(const k of acKeys){const el=$('acP_'+k);if(admin)el.checked=true;else if(acPriv.includes(k))el.checked=false;el.disabled=admin||acPriv.includes(k)||!edit||!acGrant54(k);}solDeps48('acP_',admin);cadPermissionDeps('acP_',admin);if(!admin&&acDep.some(k=>$('acP_'+k).checked))$('acP_consultar_entregas').checked=true;$('acP_consultar_entregas').disabled=admin||acDep.some(k=>$('acP_'+k).checked);adminDeps54('acP_',admin);for(const k of acKeys){if(!edit||!acGrant54(k))$('acP_'+k).disabled=true;}}", antigo);
const call = (ctx, nome, ...args) => vm.runInContext(nome, ctx)(...args);

const adminKeys = ['consultar_usuarios','cadastrar_usuarios','editar_usuarios','inativar_usuarios','redefinir_senhas','gerenciar_perfis'];
const entregas = ['criar_entregas','editar_entregas','excluir_entregas','fechar_competencias','emitir_relatorios'];
const priv = ['gerenciar_usuarios'];
const chaves = ['consultar','criar_dev_trc','editar_dev_trc','criar_estorno','encaminhar_financeiro','concluir_estorno','concluir_dev_trc','cancelar_solicitacoes','reabrir_solicitacoes','cancelar_estorno_financeiro','consultar_lojas','cadastrar_lojas','editar_lojas','consultar_entregadores','cadastrar_entregadores','editar_entregadores','inativar_entregadores','alterar_tarifas','consultar_entregas',...entregas,...adminKeys,...priv];
Object.assign(antigo, { acKeys: chaves, acPriv: priv, acDep: entregas, adminKeys54: adminKeys });

const selecoes = [[], chaves, ...chaves.map(k=>[k]), ['criar_entregas','editar_usuarios','criar_estorno','alterar_tarifas']];
const concessoes = [()=>true, ()=>false, k=>!['consultar_usuarios','consultar_entregas','gerenciar_usuarios'].includes(k)];
const modelos = [undefined,{id:'m',acoes:['criar_entregas','consultar_usuarios','gerenciar_usuarios']},{id:'m',acoes:['consultar_entregas','consultar_lojas']}];

function montar(prefix, selecionadas, ausente, modelo) {
  const estado = {};
  const controles = {};
  for (const k of chaves) {
    if (k === ausente) continue;
    const s = { checked: selecionadas.includes(k), disabled: true, herdada: false };
    estado[k] = s;
    controles[prefix+k] = {
      get checked(){ return s.checked; }, set checked(v){s.checked=v;},
      get disabled(){return s.disabled;}, set disabled(v){s.disabled=v;},
      closest(){return {classList:{toggle(nome,v){assert.equal(nome,'permissao-base-dev7');s.herdada=v;}}};}
    };
  }
  controles.conta46Perfil = {value: modelo?.id || ''};
  return {estado, obter: k=>controles[k]};
}

function comparar(prefix, selecionadas, ausente, modelo, conceder, executarAntigo, executarNovo) {
  const a = montar(prefix,selecionadas,ausente,modelo);
  const b = montar(prefix,selecionadas,ausente,modelo);
  Object.assign(antigo,{ $:a.obter,acGrant54:conceder,conta48Modelos:modelo?[modelo]:[] });
  executarAntigo();
  executarNovo(b.obter);
  assert.deepEqual(b.estado,a.estado);
}

test('edição de conta preserva regras de administrador, edição e concessão',()=>{
  for(const admin of [false,true]) for(const edit of [false,true]) for(const selecionadas of selecoes) for(const conceder of concessoes){
    comparar('acP_',selecionadas,null,undefined,conceder,()=>call(antigo,'regrasContaExistenteAnterior',admin,edit),obter=>call(novo,'portalRegrasFormularioContaExistente',obter,admin,edit,chaves,priv,entregas,adminKeys,conceder));
  }
});

test('perfil personalizado preserva dependências inclusive campos ausentes',()=>{
  for(const selecionadas of selecoes) for(const conceder of concessoes) for(const ausente of [null,'consultar_entregas','consultar_usuarios','consultar','consultar_lojas']){
    comparar('modP_',selecionadas,ausente,undefined,conceder,()=>call(antigo,'modelRules'),obter=>call(novo,'portalRegrasFormularioPerfil',obter,chaves,entregas,adminKeys,conceder));
  }
});

test('nova conta preserva permissões herdadas e bloqueios finais',()=>{
  for(const modelo of modelos) for(const selecionadas of selecoes) for(const conceder of concessoes) for(const ausente of [null,'consultar_entregas','criar_entregas','consultar_usuarios']){
    comparar('novoP7_',selecionadas,ausente,modelo,conceder,()=>call(antigo,'regrasContaDev7'),obter=>call(novo,'portalRegrasFormularioNovaConta',obter,modelo,chaves,priv,entregas,adminKeys,conceder));
  }
});

test('seleção de permissões preserva ordem e ignora campos ausentes',()=>{
  for(const [prefix,nome] of [['acP_','acSelected'],['modP_','modelSelected'],['novoP7_','contaAcoesDev7']]) for(const selecionadas of selecoes) for(const ausente of [null,'consultar','gerenciar_usuarios']){
    const a=montar(prefix,selecionadas,ausente);
    antigo.$=a.obter;
    assert.equal(JSON.stringify(call(novo,'portalPermissoesSelecionadas',prefix,a.obter,chaves)),JSON.stringify(call(antigo,nome)));
  }
});

test('prévia de Produção contém oito opções desabilitadas sem chaves de envio',()=>{
  const doc={createElement:tag=>({tag,children:[],append(...xs){this.children.push(...xs);}})};
  const root=doc.createElement('div');
  const fs=call(novo,'portalMontarProducaoPendente',root,doc);
  assert.equal(root.children[0],fs);
  assert.equal(fs.disabled,true);
  const labels=fs.children.filter(x=>x.tag==='label');
  assert.equal(labels.length,8);
  for(const label of labels){
    const cb=label.children[0];
    assert.equal(cb.type,'checkbox');
    assert.equal(cb.disabled,true);
    assert.equal(cb.id,undefined);
    assert.equal(cb.name,undefined);
    assert.equal(cb.checked,undefined);
  }
  assert.match(fs.children[1].textContent,/Ainda não disponíveis/);
});
test('dependências candidatas liberam a consulta ao retirar a ação dependente e respeitam concessão',()=>{
  for(const prefix of ['acP_','modP_','novoP7_']){
    for(const [gerenciar,conferir] of [[true,false],[false,true],[false,false],[true,true]]){
      const m={
        consultar_separacao_producao:{checked:false,disabled:false},
        consultar_designacoes_producao:{checked:false,disabled:true},
        gerenciar_designacoes_producao:{checked:gerenciar},
        conferir_retiradas_producao:{checked:conferir}
      };
      call(novo,'portalDependenciasProducao',prefix,false,k=>m[k.slice(prefix.length)],()=>true);
      assert.equal(m.consultar_separacao_producao.checked,gerenciar);
      assert.equal(m.consultar_separacao_producao.disabled,gerenciar);
      assert.equal(m.consultar_designacoes_producao.checked,gerenciar||conferir);
      assert.equal(m.consultar_designacoes_producao.disabled,gerenciar||conferir);
      m.gerenciar_designacoes_producao.checked=false;
      m.conferir_retiradas_producao.checked=false;
      call(novo,'portalDependenciasProducao',prefix,false,k=>m[k.slice(prefix.length)],()=>true);
      assert.equal(m.consultar_separacao_producao.disabled,false);
      assert.equal(m.consultar_designacoes_producao.disabled,false);
      call(novo,'portalDependenciasProducao',prefix,false,k=>m[k.slice(prefix.length)],()=>false);
      assert.equal(m.consultar_separacao_producao.disabled,true);
      assert.equal(m.consultar_designacoes_producao.disabled,true);
    }
    assert.doesNotThrow(()=>call(novo,'portalDependenciasProducao',prefix,false,()=>undefined,()=>false));
  }
});

test('sem acesso remove permissões e modelo sem eliminar o cadastro; quatro tipos no seletor',()=>{
  const ctx={row:{revisao:'rev',nome:'Colaborador teste'},modelo:{id:'modelo',revisao:'rev-modelo'}};
  const campos={acTipo18:'nenhum',acPerfil:'atendimento',acLoja:'loja-teste',acNome:'Colaborador teste',acConta:'conta-teste',acAtivo:'true'};
  const obter=k=>({value:campos[k]});
  const payload=vm.runInContext('portalDadosContaAcesso',novo)(ctx,obter,()=>['consultar']);
  assert.equal(payload.p_tipo_acesso,'nenhum');
  assert.equal(payload.p_ativo,false);
  assert.equal(payload.p_acoes.length,0);
  assert.equal(payload.p_modelo_id,null);
  assert.equal(payload.p_auth_id,'conta-teste');
  const seletor=ler('../index.html').match(/<select id="acTipo18" required>([\s\S]*?)<\/select\s*>/)[1];
  assert.deepEqual([...seletor.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]),['nenhum','individual','operacional','admin']);
});
