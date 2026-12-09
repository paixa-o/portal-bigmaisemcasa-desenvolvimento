import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const a=vm.createContext({TextEncoder}),b=vm.createContext({TextEncoder});
vm.runInContext("function contaAnterior(ctx, active, habilitarSeparador){let payload;\n    const tipo =\n        $('conta50Tipo').value === 'individual' && !habilitarSeparador\n          ? 'nenhum'\n          : $('conta50Tipo').value,\n      login = $('conta46Login').value.trim().toLowerCase(),\n      cpf = $('conta50Cpf').value.replace(/\\D/g, ''),\n      lojas = escopo51Valores('conta'),\n      acoes = tipo === 'operacional' ? contaAcoesDev7() : [];\n    if (tipo === 'admin' || (ctx.existente && tipo === 'nenhum')) {\n      conta17Aba('ac');\n      $('conta46Msg').textContent =\n        'Para vincular uma conta, escolha Operacional ou habilite a separação no acesso Individual.';\n      return;\n    }\n    if (tipo === 'operacional' && !acoes.length) {\n      conta17Aba('ac');\n      $('conta46Msg').textContent = 'Selecione um perfil ou pelo menos uma permissão do portal.';\n      return;\n    }\n    if (habilitarSeparador && tipo === 'nenhum') {\n      conta17Aba('ac');\n      $('conta46Msg').textContent =\n        'Selecione uma conta individual ou operacional para o separador.';\n      return;\n    }\n    if (\n      cpf.length !== 11 ||\n      !lojas.length ||\n      !Array.isArray(acoes) ||\n      (tipo === 'operacional' && !/^[a-z0-9][a-z0-9._@-]{0,119}$/.test(login))\n    ) {\n      $('conta46Msg').textContent = 'Confira CPF, lojas, usuário e perfil.';\n      return;\n    }\n    payload = {\n      token: active,\n      tipo,\n      login,\n      nome: $('conta46Nome').value.trim(),\n      nome_exibicao: tipo === 'operacional' ? $('conta46Exibicao').value.trim() : '',\n      chapa: $('conta48Chapa').value.trim().toUpperCase(),\n      cpf,\n      telefone: $('conta50Tel').value.replace(/\\D/g, ''),\n      cargo: $('conta48Cargo').value.trim(),\n      lojas,\n      acoes,\n      motorista: $('conta50M').checked ? tarifaDev6($('conta48Motorista').value) : '',\n      ajudante: $('conta50A').checked ? tarifaDev6($('conta48Ajudante').value) : '',\n      existente: ctx.existente?.entregador_id || null,\n      revisao: ctx.existente?.revisao || null,\n    };\n    if (\n      ctx.origemEntrega &&\n      (!['Motorista', 'Ajudante', 'Motorista e ajudante'].includes(payload.cargo) ||\n        (!payload.motorista && !payload.ajudante))\n    ) {\n      $('conta46Msg').textContent =\n        'Selecione motorista e/ou ajudante e informe a tarifa correspondente.';\n      return;\n    }\n    if (\n      ($('conta50M').checked && !payload.motorista) ||\n      ($('conta50A').checked && !payload.ajudante)\n    ) {\n      $('conta46Msg').textContent = 'Informe a tarifa da atuação habilitada.';\n      return;\n    }\nreturn payload;\n}\nfunction senhaAnterior(senha){\n    if (\n      senha !== $('conta46Senha2').value ||\n      senha.length < 6 ||\n      new TextEncoder().encode(senha).length > 72\n    ) {\n      $('conta46Msg').textContent = 'Confira a confirmação da senha.';\n      return;\n    }\nreturn true;\n}\nfunction impactoAnterior(impacto){\n    if (\n      !impacto ||\n      !Array.isArray(impacto.contas) ||\n      impacto.total !== impacto.contas.length ||\n      !/^[a-f0-9]{32}$/.test(impacto.assinatura || '')\n    )\n      throw Error('Prévia de impacto não confirmada.');\n    const rotulo = (k) => acGroups.flatMap((g) => g[1]).find((x) => x[0] === k)?.[1] || k;\n    const resumo = impacto.contas\n      .map(\n        (c) =>\n          c.nome +\n          ' (' +\n          (c.ativo ? 'ativo' : 'inativo') +\n          ')\\nAdicionar: ' +\n          (c.adicionar.map(rotulo).join(', ') || 'nenhuma') +\n          '\\nRemover: ' +\n          (c.remover.map(rotulo).join(', ') || 'nenhuma') +\n          '\\nExtras atuais preservadas: ' +\n          (c.extras.map(rotulo).join(', ') || 'nenhuma')\n      )\n      .join('\\n\\n');\nreturn resumo;\n}\nfunction resultadoAnterior(data,params){\n    if (\n      !modelUuid(data?.id) ||\n      !modelUuid(data?.revisao) ||\n      data.nome !== params.p_nome ||\n      data.base !== params.p_base ||\n      data.ativo !== params.p_ativo ||\n      JSON.stringify(data.acoes?.slice().sort()) !== JSON.stringify(params.p_acoes.slice().sort())\n    )\n      throw Error('Gravação não confirmada. Atualize os perfis antes de repetir.');\n}",a);
vm.runInContext(readFileSync(new URL('../global/js/administracao/formularios-acesso.js',import.meta.url),'utf8'),b);
const call=(c,n,...args)=>vm.runInContext(n,c)(...args);
const eq=(x,y)=>assert.equal(JSON.stringify(x),JSON.stringify(y));
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message};}};
test('nova conta preserva validações, mensagens, aba e dados enviados',()=>{
  const base={conta50Tipo:'operacional',conta46Login:' TESTE ',conta50Cpf:'123.456.789-00',conta46Nome:' Nome Teste ',conta46Exibicao:' Nome ',conta48Chapa:' ab12 ',conta50Tel:'(33) 99999-0000',conta48Cargo:'Motorista',conta50M:true,conta50A:false,conta48Motorista:'2,50',conta48Ajudante:''};
  const tarifa=v=>String(v).replace(',','.');
  for(const tipo of ['operacional','individual','nenhum','admin'])for(const sep of [true,false])for(const ctx of [{},{existente:{entregador_id:'e1',revisao:'r'}},{origemEntrega:true}])for(const variacao of [{},{conta50Cpf:'1'},{conta46Login:'?'},{conta48Cargo:'Outro'},{conta48Motorista:''},{conta50M:false},{conta50A:true}])for(const lojas of [[],['l9']])for(const acoes of [[],['consultar']]){
    const dados={...base,conta50Tipo:tipo,...variacao},msg={textContent:''};let aba;
    const obter=k=>k==='conta46Msg'?msg:{value:dados[k],checked:dados[k]};
    Object.assign(a,{$:obter,conta17Aba:k=>aba=k,escopo51Valores:()=>lojas,contaAcoesDev7:()=>acoes,tarifaDev6:tarifa});
    const anterior=call(a,'contaAnterior',ctx,'token-ficticio',sep);
    const semFinalidade=anterior && anterior.tipo==='nenhum' && !anterior.motorista && !anterior.ajudante;
    const esperado=semFinalidade
      ? {erro:'Selecione pelo menos uma finalidade: acesso ao portal, separação, motorista ou ajudante.',aba:'ac'}
      : anterior?{payload:anterior}:{erro:msg.textContent,...(aba?{aba}:{})};
    eq(call(b,'portalPrepararNovaConta',ctx,'token-ficticio',sep,obter,()=>lojas,()=>acoes,tarifa),esperado);
  }
});
test('confirmação de senha mantém seis caracteres e limite de 72 bytes UTF-8',()=>{
  for(const senha of ['','12345','123456','a'.repeat(72),'a'.repeat(73),'á'.repeat(36),'á'.repeat(37),'😀'.repeat(18),'😀'.repeat(19)])for(const confirmacao of [senha,'diferente']){
    const msg={};a.$=k=>k==='conta46Msg'?msg:{value:confirmacao};
    eq(call(b,'portalConfirmacaoSenhaValida',senha,confirmacao),call(a,'senhaAnterior',senha)===true);
  }
});
test('impacto do perfil conserva assinatura, totais, extras e resumo de confirmação',()=>{
  const grupos=[['G',[['a','Ação A'],['b','Ação B']]]];a.acGroups=grupos;
  const contas=[{nome:'Conta teste',ativo:true,adicionar:['a'],remover:['b'],extras:['x']},{nome:'Outra',ativo:false,adicionar:[],remover:[],extras:[]}];
  for(const impacto of [null,{}, {contas:[],total:0,assinatura:'a'.repeat(32)},{contas,total:2,assinatura:'a'.repeat(32)},{contas,total:1,assinatura:'a'.repeat(32)},{contas,total:2,assinatura:'x'}]){
    eq(resultado(()=>call(b,'portalResumoImpactoPerfil',impacto,grupos)),resultado(()=>call(a,'impactoAnterior',impacto)));
  }
});
test('gravação do perfil exige confirmação da identidade, revisão e permissões',()=>{
  const uuid=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);a.modelUuid=uuid;
  const params={p_nome:'Perfil',p_base:'atendimento',p_ativo:true,p_acoes:['a','b']};
  const data={id:'a'.repeat(32),revisao:'b'.repeat(32),nome:'Perfil',base:'atendimento',ativo:true,acoes:['b','a']};
  for(const d of [null,{},data,{...data,id:'x'},{...data,revisao:'x'},{...data,nome:'Outro'},{...data,base:'outro'},{...data,ativo:false},{...data,acoes:['a']},{...data,acoes:undefined}]){
    eq(resultado(()=>call(b,'portalValidarGravacaoPerfil',d,params,uuid)),resultado(()=>call(a,'resultadoAnterior',d,params)));
  }
});

test('Code 128 de ativação representa exatamente a autorização de 32 caracteres',()=>{
 const codigo='0123456789abcdef0123456789abcdef';
 const r=call(b,'portalCodigo128Ativacao',codigo);
 assert.equal(r.simbolos[0],104);
 assert.equal(r.simbolos.at(-1),106);
 assert.equal(r.simbolos.slice(1,-2).map(v=>String.fromCharCode(v+32)).join(''),codigo);
 assert.equal(r.simbolos.at(-2),r.simbolos.slice(1,-2).reduce((s,v,i)=>s+v*(i+1),104)%103);
 assert.equal(r.largura,407);
 assert.equal(r.barras[0][0],10);
 assert.ok(r.barras.at(-1)[0]+r.barras.at(-1)[1]<=r.largura-10);
 for(const v of ['123456','A'.repeat(32),'a'.repeat(31),'g'.repeat(32),null])assert.equal(call(b,'portalCodigo128Ativacao',v),null);
});
test('padrões Code 128 têm módulos e alternância válidos',()=>{
 const padroes=vm.runInContext('portalCode128Padroes',b);
 assert.equal(padroes.length,107);
 for(let i=0;i<107;i++){
  assert.match(padroes[i],/^[1-4]+$/);
  assert.equal(padroes[i].length,i===106?7:6);
  assert.equal([...padroes[i]].reduce((a,n)=>a+Number(n),0),i===106?13:11);
 }
 assert.equal(padroes[104],'211214');
 assert.equal(padroes[106],'2331112');
});
