import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const a=vm.createContext({}),b=vm.createContext({});
vm.runInContext("function listaAnterior(data){\n    if (\n      !Array.isArray(data) ||\n      data.some(\n        (x) =>\n          !x ||\n          typeof x.nome !== 'string' ||\n          (x.entregador_id !== null &&\n            (typeof x.entregador_id !== 'string' ||\n              (x.chapa !== null && typeof x.chapa !== 'string') ||\n              !/^[a-f0-9]{32}$/.test(x.revisao || '')))\n      )\n    )\n      throw Error('Lista funcional inválida. Confira SQL 48.');\n}\nfunction assinaturaAtuacoes17() {\n  return JSON.stringify(\n    ['func48Motorista', 'func48Ajudante'].map((id, i) => {\n      const x = tarifaDev6($(id).value);\n      return [\n        $(i ? 'func17Ajudante' : 'func17Motorista').checked,\n        /^\\d+(?:\\.\\d{1,2})?$/.test(x) ? Number(x).toFixed(2) : x,\n      ];\n    })\n  );\n}\nfunction funcActionsDev3(a) {\n  const f = document.createDocumentFragment(),\n    editar = acCan54('editar_usuarios') && acFuncionario54(a);\n  if (editar) f.append(btnDev3('Editar cadastro', () => func48Edit(a)));\n  if (\n    !editar &&\n    acCan54('cadastrar_usuarios') &&\n    acCan54('editar_usuarios') &&\n    a.entregador_id &&\n    !a.auth_id &&\n    a.situacao === 'Ativo'\n  )\n    f.append(btnDev3('Habilitar acesso operacional', () => openConta46(null, a)));\n  if (a.ativacao_pendente && acCan54('redefinir_senhas') && acFuncionario54(a))\n    f.append(btnDev3('Novo código', () => reemitir51(a)));\n  if (!editar && podeSituacaoFunc(a))\n    f.append(btnDev3('Alterar situação', () => editarLegadoDev3(a)));\n  return f;\n}\nfunction previaAnterior(m,modelTarget){const div={append:p=>textos.push(p.textContent)};const textos=[];\n  for (const [label, arr] of [\n    ['Adicionar', m.acoes.filter((x) => !modelTarget.acoes.includes(x))],\n    ['Remover', modelTarget.acoes.filter((x) => !m.acoes.includes(x))],\n  ]) {\n    const p = document.createElement('p');\n    p.textContent =\n      label +\n      ': ' +\n      (arr.map((k) => acGroups.flatMap((g) => g[1]).find((x) => x[0] === k)?.[1] || k).join(', ') ||\n        'nenhuma');\n    div.append(p);\n  }\nreturn textos;}\nfunction situacaoAnterior(a,data){\n  const status = a.situacao === 'Ativo' ? 'Inativo' : 'Ativo';\nconst payload={ p_entregador_id: a.entregador_id, p_revisao: a.revisao, p_status: status };\n    if (data?.sucesso !== true || data.status !== status) throw Error('Situação não confirmada.');\nreturn {status,payload};\n}",a);
vm.runInContext(ler('../global/js/administracao/cadastros.js')+'\n'+ler('../global/js/administracao/formularios-acesso.js'),b);
const call=(ctx,n,...args)=>vm.runInContext(n,ctx)(...args);
const eq=(x,y)=>assert.equal(JSON.stringify(x),JSON.stringify(y));
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message};}};
const comparar=(x,y)=>eq(resultado(x),resultado(y));
const row={nome:'Teste',entregador_id:'e1',chapa:'ABC',revisao:'a'.repeat(32)};
test('lista funcional conserva contratos de identidade, chapa e revisão',()=>{
  for(const data of [null,{},[],[null],[row],[{...row,entregador_id:null}],[{...row,chapa:null}],[{...row,chapa:1}],[{...row,revisao:'x'}],[{...row,nome:null}],[{...row,entregador_id:1}],[{...row,entregador_id:undefined}]]){
    comparar(()=>call(b,'portalValidarListaFuncionarios',data),()=>call(a,'listaAnterior',data));
  }
});
test('assinatura de atuações preserva tarifas e seleção de motorista e ajudante',()=>{
  const tarifa=v=>String(v??'').trim().replace(',','.');
  for(const m of [true,false])for(const aj of [true,false])for(const vm of ['','2,50','2.5','x'])for(const va of ['','1,00','1.0','x']){
    const dados={func48Motorista:{value:vm},func48Ajudante:{value:va},func17Motorista:{checked:m},func17Ajudante:{checked:aj}},obter=k=>dados[k];
    Object.assign(a,{$:obter,tarifaDev6:tarifa});
    eq(call(b,'portalAssinaturaAtuacoesFuncionario',obter,tarifa),call(a,'assinaturaAtuacoes17'));
  }
});
test('ações administrativas mantêm ordem, condições e chamadas de autorização',()=>{
  const rotulos={editar:'Editar cadastro',habilitar:'Habilitar acesso operacional',codigo:'Novo código',situacao:'Alterar situação'};
  for(const mask of Array.from({length:512},(_,i)=>i)){
    const flag=n=>!!(mask&(1<<n));
    const r={entregador_id:flag(0)?'e1':null,auth_id:flag(1)?'a1':null,situacao:flag(2)?'Ativo':'Inativo',ativacao_pendente:flag(3)};
    const la=[],lb=[],ra=[],rb=[];
    const pode=(log,k)=>{log.push(k);return flag(k==='editar_usuarios'?4:k==='cadastrar_usuarios'?5:6);};
    const funcionario=log=>{log.push('funcionario');return flag(7);};
    const situacao=log=>{log.push('situacao');return flag(8);};
    Object.assign(a,{document:{createDocumentFragment:()=>({append:v=>ra.push(v)})},btnDev3:t=>t,acCan54:k=>pode(la,k),acFuncionario54:()=>funcionario(la),podeSituacaoFunc:()=>situacao(la)});
    call(a,'funcActionsDev3',r);
    call(b,'portalAcoesFuncionario',r,k=>pode(lb,k),()=>funcionario(lb),()=>situacao(lb),k=>rb.push(rotulos[k]));
    eq(rb,ra);eq(lb,la);
  }
});
test('prévia de perfil conserva permissões adicionadas e removidas, ordem e rótulos',()=>{
  const groups=[['Grupo',[['a','Ação A'],['b','Ação B']]]];
  a.acGroups=groups;a.document={createElement:()=>({textContent:''})};
  for(const ac of [[],['a'],['a','b'],['b','x']])for(const tc of [[],['b'],['x','a'],['a','b','x']]){
    const m={acoes:ac},target={acoes:tc};
    eq(call(b,'portalPreviaPermissoesPerfil',m,target,groups),call(a,'previaAnterior',m,target));
  }
});
test('situação conserva alternância, identidade, revisão e confirmação remota',()=>{
  for(const situacao of ['Ativo','Inativo',null])for(const data of [null,{}, {sucesso:true,status:'Ativo'},{sucesso:true,status:'Inativo'},{sucesso:false,status:'Ativo'}]){
    const r={...row,situacao};
    comparar(()=>{const status=call(b,'portalProximaSituacaoFuncionario',r),payload=call(b,'portalDadosSituacaoFuncionario',r,status);call(b,'portalValidarResultadoSituacaoFuncionario',data,status);return {status,payload};},()=>call(a,'situacaoAnterior',r,data));
  }
});
