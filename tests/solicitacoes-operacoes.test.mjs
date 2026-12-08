import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const antigo=vm.createContext({});
const novo=vm.createContext({});
// Referência congelada de trechos do controlador anterior (c722d34).
vm.runInContext("function acoesAnterior(r,podeLoja,add){if(!podeLoja('consultar',r.loja))return;const dev=['DEV','TRC'].includes(r.tipo);if(dev&&(r.tipo!=='DEV'||r.dev_vinculada===false)&&r.status==='Em andamento'&&podeLoja('concluir_dev_trc',r.loja))add('Concluir','Concluída');if((r.tipo!=='DEV'||r.dev_vinculada===false)&&(r.status==='Em andamento'||r.tipo==='EST'&&r.status==='Aguardando Financeiro'&&podeLoja('cancelar_estorno_financeiro',r.loja))&&podeLoja('cancelar_solicitacoes',r.loja))add('Cancelar','Cancelada');if((r.tipo!=='DEV'||r.dev_vinculada===false)&&(r.status==='Cancelada'&&!r.estorno_historico||dev&&r.status==='Concluída')&&podeLoja('reabrir_solicitacoes',r.loja))add('Reabrir','Em andamento');if((dev&&['Em andamento','Concluída'].includes(r.status))||r.tipo==='EST')add(dev?'Canhoto':'Registro de estorno','documento');}\nfunction validarDocumentoAnterior(r,d){if(!d||d.protocolo!==r.protocolo||d.tipo!==r.tipo||d.loja!==r.loja||d.status!==r.status||!/^[a-f0-9]{32}$/.test(d.revisao||''))throw Error('Registro alterado ou resposta inválida. Atualize a lista.');}\nfunction validarConferenciaAnterior(d){if(!Array.isArray(d.produtos)||d.produtos.length>20||typeof d.compraInteira!=='boolean'||d.produtos.some(x=>!x||typeof x.sku!=='string'||typeof x.quantidade!=='string'))throw Error('Dados de conferência inválidos. Atualize a lista.');}\nfunction parametrosAnterior(ctx){let itens=null,motivo=null;if(ctx.action==='Cancelada'){motivo=$('doc53Motivo').value.trim();if(!motivo)throw Error('Informe o motivo do cancelamento.');}if(ctx.action==='Concluída'){itens=catResetConfDev814.payload();if(itens.length>20||!itens.length&&!ctx.d.compraInteira)throw Error('Confira a quantidade de itens.');}return {p_protocolo:ctx.r.protocolo,p_revisao:ctx.d.revisao,p_novo:ctx.action,p_motivo:motivo,p_itens:itens};}\nfunction resultadoAnterior(data,ctx){if(data?.sucesso!==true||data.status!==ctx.action)throw Error('Resultado não confirmado.');}\nfunction mensagemAnterior(err){return ({'42501':'Operação não autorizada.','23514':'Transição bloqueada ou devolução vinculada a estorno.','23505':'Já existe estorno ativo.','23503':'Devolução vinculada inválida.','40001':'Registro alterado por outra operação.','22023':'Confira os dados informados.'})[err.code]||'Resultado não confirmado. Feche e consulte antes de repetir.';}",antigo);
vm.runInContext(readFileSync(new URL('../solicitacoes/operacoes-documentos.js',import.meta.url),'utf8'),novo);
const call=(ctx,n,...args)=>vm.runInContext(n,ctx)(...args);
const igual=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message};}};
const permissoes=['consultar','concluir_dev_trc','cancelar_estorno_financeiro','cancelar_solicitacoes','reabrir_solicitacoes'];

test('ações conservam ordem, consulta, vínculos e permissões por loja',()=>{
  for(const tipo of ['DEV','TRC','EST','outro'])for(const status of ['Em andamento','Aguardando Financeiro','Concluída','Cancelada','outro'])for(const dev_vinculada of [true,false,null,undefined])for(const estorno_historico of [true,false,undefined])for(const loja of ['A','B'])for(let mask=0;mask<32;mask++){
    const r={tipo,status,dev_vinculada,estorno_historico,loja};
    const a=[],b=[];
    const ambiente=log=>({
      pode:(acao,l)=>{log.push(['permissao',acao,l]);return l==='A'&&Boolean(mask&(1<<permissoes.indexOf(acao)));},
      add:(...args)=>log.push(['acao',...args])
    });
    const x=ambiente(a),y=ambiente(b);
    call(antigo,'acoesAnterior',r,x.pode,x.add);
    call(novo,'portalAcoesDocumentoSolicitacao',r,y.pode,y.add);
    igual(b,a);
  }
});

const r={protocolo:'DEV-1',tipo:'DEV',loja:'A',status:'Em andamento'};
const d={...r,revisao:'a'.repeat(32),produtos:[{sku:'A',quantidade:'1'}],compraInteira:false};
test('documentos preservam validação de identidade e revisão',()=>{
  for(const v of [null,{},d,{...d,protocolo:'B'},{...d,tipo:'TRC'},{...d,loja:'B'},{...d,status:'Cancelada'},{...d,revisao:null},{...d,revisao:'x'}]){
    igual(resultado(()=>call(novo,'portalValidarDocumentoSolicitacao',r,v)),resultado(()=>call(antigo,'validarDocumentoAnterior',r,v)));
  }
});
test('conferência conserva validações de produtos e compra inteira',()=>{
  for(const v of [d,{...d,produtos:[]},{...d,compraInteira:true},{...d,compraInteira:null},{...d,produtos:null},{...d,produtos:Array(21).fill(d.produtos[0])},{...d,produtos:[null]},{...d,produtos:[{sku:1,quantidade:'1'}]},{...d,produtos:[{sku:'A',quantidade:1}]}]){
    igual(resultado(()=>call(novo,'portalValidarConferenciaSolicitacao',v)),resultado(()=>call(antigo,'validarConferenciaAnterior',v)));
  }
});
test('parâmetros de status preservam motivo, conferência e ordem das chamadas',()=>{
  for(const action of ['Cancelada','Concluída','Em andamento'])for(const compraInteira of [true,false])for(const motivo of ['','   ','  Teste  '])for(const itens of [[],d.produtos,Array(20).fill(d.produtos[0]),Array(21).fill(d.produtos[0])])for(const falha of [true,false]){
    const ctx={r,d:{...d,compraInteira},action};
    const a=[],b=[];
    const ambiente=log=>({obter:id=>{log.push(id);return {value:motivo};},payload:()=>{log.push('payload');if(falha)throw Error('Catálogo inválido');return itens;}});
    const x=ambiente(a),y=ambiente(b);
    Object.assign(antigo,{$:x.obter,catResetConfDev814:{payload:x.payload}});
    igual(resultado(()=>call(novo,'portalParametrosAlterarStatus',ctx,y.obter,y.payload)),resultado(()=>call(antigo,'parametrosAnterior',ctx)));
    igual(b,a);
  }
});
test('confirmação de resultado e mensagens operacionais preservadas',()=>{
  for(const action of ['Cancelada','Concluída','Em andamento'])for(const data of [null,{}, {sucesso:true,status:action},{sucesso:false,status:action},{sucesso:true,status:'outro'}]){
    igual(resultado(()=>call(novo,'portalValidarResultadoStatus',data,action)),resultado(()=>call(antigo,'resultadoAnterior',data,{action})));
  }
  for(const code of ['42501','23514','23505','23503','40001','22023','outro',undefined]){
    igual(call(novo,'portalMensagemErroStatus',{code}),call(antigo,'mensagemAnterior',{code}));
  }
});
