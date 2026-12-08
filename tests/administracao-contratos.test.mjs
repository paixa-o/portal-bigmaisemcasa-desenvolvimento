import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const a=vm.createContext({}),b=vm.createContext({});
vm.runInContext("function cadPayload(ctx) {\n  const p = { p_chave: ctx.key, p_id: ctx.row?.id ?? null, p_revisao: ctx.row?.revisao ?? null };\n  for (const [k] of cadFields[ctx.tipo])\n    p['p_' + k] =\n      ctx.somenteSituacao && k !== 'status'\n        ? String(ctx.row[k] ?? '')\n        : ['cnpj', 'cpf', 'telefone'].includes(k)\n          ? $('cadF_' + k).value.replace(/\\D/g, '')\n          : k === 'tarifa'\n            ? tarifaDev6($('cadF_' + k).value)\n            : $('cadF_' + k).value.trim();\n  if (ctx.tipo === 'lojas') {\n    if (\n      !/^\\d{1,6}$/.test(p.p_numero) ||\n      Number(p.p_numero) === 0 ||\n      !/^([0-9]{14})?$/.test(p.p_cnpj)\n    )\n      throw Error('Informe um número de loja válido e CNPJ com 14 dígitos, ou vazio.');\n  } else {\n    p.p_chapa = p.p_chapa.toUpperCase();\n    p.p_tarifa = p.p_tarifa.replace(',', '.');\n    if (\n      !/^[A-Z0-9]{1,40}$/.test(p.p_chapa) ||\n      !/^\\d{1,5}(\\.\\d{1,2})?$/.test(p.p_tarifa) ||\n      Number(p.p_tarifa) <= 0 ||\n      Number(p.p_tarifa) > 10000 ||\n      !/^([0-9]{11})?$/.test(p.p_cpf) ||\n      !/^([0-9]{10,11})?$/.test(p.p_telefone)\n    )\n      throw Error('Confira chapa, tarifa, CPF e telefone.');\n  }\n  return p;\n}\nfunction acPayload() {\n  const tipo = $('acTipo18').value,\n    perfil = $('acPerfil').value,\n    acoes = tipo === 'individual' ? [] : acSelected(),\n    loja = perfil === 'admin' ? null : $('acLoja').value,\n    nome = $('acNome').value.trim();\n  if (!nome || (!loja && perfil !== 'admin'))\n    throw Error('Informe nome, perfil e loja autorizada.');\n  if (tipo === 'operacional' && !acoes.length)\n    throw Error('Selecione pelo menos uma permissão operacional.');\n  if (tipo === 'individual' && perfil === 'admin')\n    throw Error('Altere primeiro o perfil administrativo protegido.');\n  return {\n    p_auth_id: $('acConta').value,\n    p_revisao: acCtx.row?.revisao ?? null,\n    p_nome: acCtx.row?.nome ?? nome,\n    p_perfil: perfil,\n    p_loja_id: loja,\n    p_acoes: acoes,\n    p_ativo: tipo !== 'individual' && $('acAtivo').value === 'true',\n    p_modelo_id: tipo !== 'operacional' ? null : (acCtx.modelo?.id ?? null),\n    p_revisao_modelo: tipo !== 'operacional' ? null : (acCtx.modelo?.revisao ?? null),\n    p_tipo_acesso: tipo,\n  };\n}\nfunction assinaturaFunc48() {\n  const normalizar = (el) => {\n    if (el.type === 'checkbox') return el.checked;\n    const v = el.value;\n    if (['func50Cpf', 'func50Tel'].includes(el.id)) return v.replace(/\\D/g, '');\n    if (['func48Motorista', 'func48Ajudante'].includes(el.id)) {\n      const t = tarifaDev6(v);\n      return /^\\d+(?:\\.\\d{1,2})?$/.test(t) ? Number(t).toFixed(2) : t;\n    }\n    return v;\n  };\n  return JSON.stringify(\n    [...$('func48Campos').querySelectorAll('input,select')].map((el) => [\n      el.id || el.value,\n      normalizar(el),\n    ])\n  );\n}\nfunction cadError(e) {\n  return (\n    {\n      42501: 'Operação não autorizada.',\n      40001: 'Cadastro alterado por outro usuário. Feche e atualize a lista.',\n      23505: 'Número de loja, chapa ou CPF já cadastrado.',\n      23514: 'Alteração bloqueada para preservar o histórico.',\n      22023: 'Dados inválidos. Confira os campos.',\n    }[e.code] ||\n    e.message ||\n    'Não foi possível concluir a operação.'\n  );\n}\nfunction acError(e) {\n  return (\n    {\n      42501: 'Operação não autorizada.',\n      22023: 'Dados ou dependências de permissões inválidos.',\n      40001: 'Acesso alterado. Feche e atualize a lista.',\n      23514: 'Alteração bloqueada para proteger o administrador.',\n    }[e.code] ||\n    e.message ||\n    'Não foi possível confirmar a operação.'\n  );\n}\nfunction podeSituacaoFunc(a) {\n  return (\n    !!a.entregador_id &&\n    cadCanEdit('entregadores') &&\n    temAcao('inativar_entregadores') &&\n    !!(a.motorista || a.ajudante)\n  );\n}",a);
vm.runInContext(ler('../global/js/administracao/cadastros.js')+'\n'+ler('../global/js/administracao/formularios-acesso.js'),b);
const call=(ctx,n,...args)=>vm.runInContext(n,ctx)(...args);
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message};}};
const eq=(x,y)=>assert.equal(JSON.stringify(x),JSON.stringify(y));
const comparar=(x,y)=>eq(resultado(x),resultado(y));
const fields={lojas:['numero','nome','endereco','cnpj'].map(k=>[k]),entregadores:['nome','chapa','funcao','tarifa','cpf','telefone','status'].map(k=>[k])};
const tarifa=v=>String(v??'').trim().replace(',','.');
test('cadastros conservam identidade, normalização, limites e edição de situação',()=>{
  const base={numero:'09',nome:' Teste ',endereco:' Endereço ',cnpj:'12.345.678/0001-90',chapa:' ab12 ',funcao:'Motorista',tarifa:'2,50',cpf:'123.456.789-00',telefone:'(33) 99999-0000',status:'Ativo'};
  for(const tipo of ['lojas','entregadores'])for(const somenteSituacao of [true,false])for(const row of [null,{...base,chapa:'AB12',tarifa:'2.50',id:'r',revisao:'rev'}])for(const variant of [{},{numero:'0'},{numero:'1234567'},{cnpj:'123'},{chapa:'?'},{tarifa:'0'},{tarifa:'10001'},{tarifa:'2.123'},{cpf:'123'},{telefone:'123'},{status:'Inativo'}]){
    if(somenteSituacao&&!row)continue;
    const dados={...base,chapa:'ab12',...variant},obter=id=>({value:dados[id.slice(5)]});
    const ctx={tipo,somenteSituacao,row,key:'chave'};
    Object.assign(a,{cadFields:fields,$:obter,tarifaDev6:tarifa});
    comparar(()=>call(b,'portalDadosCadastro',ctx,fields,obter,tarifa),()=>call(a,'cadPayload',ctx));
  }
});
test('acessos conservam permissões, perfil, loja, nome e revisão',()=>{
  for(const tipo of ['operacional','individual','outro'])for(const perfil of ['admin','atendimento'])for(const loja of ['','l9'])for(const nome of ['',' Teste '])for(const acoes of [[],['consultar']])for(const ativo of ['true','false'])for(const ctx of [{},{row:{nome:'Nome original',revisao:'rev'},modelo:{id:'modelo',revisao:'mrev'}}]){
    const dados={acTipo18:tipo,acPerfil:perfil,acLoja:loja,acNome:nome,acConta:'conta',acAtivo:ativo};
    const obter=id=>({value:dados[id]}),selecionar=()=>acoes;
    Object.assign(a,{$:obter,acSelected:selecionar,acCtx:ctx});
    comparar(()=>call(b,'portalDadosContaAcesso',ctx,obter,selecionar),()=>call(a,'acPayload'));
  }
});
test('assinatura do formulário conserva normalização sem esconder alterações',()=>{
  for(const v of ['','2,50','2.5','inválido','0','123.456.789-00'])for(const checked of [true,false]){
    const campos=[{id:'func50Cpf',value:v},{id:'func50Tel',value:v},{id:'func48Motorista',value:v},{id:'func48Ajudante',value:v},{id:'',value:'l9',type:'checkbox',checked},{id:'nome',value:'Teste'}];
    Object.assign(a,{$:()=>({querySelectorAll:()=>campos}),tarifaDev6:tarifa});
    eq(call(b,'portalAssinaturaCadastroFuncionario',campos,tarifa),call(a,'assinaturaFunc48'));
  }
});
test('mensagens de cadastro e acesso preservam códigos e fallback',()=>{
  for(const code of ['42501','40001','23505','23514','22023','outro',undefined])for(const message of ['','Teste',undefined]){
    const e={code,message};
    eq(call(b,'portalMensagemErroCadastro',e),call(a,'cadError',e));
    eq(call(b,'portalMensagemErroAcesso',e),call(a,'acError',e));
  }
});
test('alteração de situação conserva vínculo, atuação e permissões',()=>{
  for(const entregador_id of [null,'e1'])for(const motorista of [null,2])for(const ajudante of [null,1])for(const editar of [true,false])for(const permitir of [true,false]){
    const r={entregador_id,motorista,ajudante},logA=[],logB=[];
    Object.assign(a,{cadCanEdit:k=>{logA.push(k);return editar;},temAcao:k=>{logA.push(k);return permitir;}});
    eq(call(b,'portalPodeAlterarSituacaoFuncionario',r,k=>{logB.push(k);return editar;},k=>{logB.push(k);return permitir;}),call(a,'podeSituacaoFunc',r));
    eq(logB,logA);
  }
});
