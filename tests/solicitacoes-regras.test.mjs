import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const util = ler('../global/js/utilitarios.js');
const antigo = vm.createContext({});
const novo = vm.createContext({});
vm.runInContext(util + '\n' + "function canForward(r){return !!r&&r.tipo==='EST'&&r.status==='Em andamento'&&podeLoja('encaminhar_financeiro',r.loja);}\nfunction canEditFiscal(r){return !!r&&r.tipo==='DEV'&&r.dev_vinculada===false&&r.status==='Em andamento'&&podeLoja('editar_dev_trc',r.loja);}\nfunction canConvert(r){return !!r&&r.status==='Em andamento'&&['DEV','TRC'].includes(r.tipo)&&(r.tipo!=='DEV'||r.dev_vinculada===false)&&podeLoja('editar_dev_trc',r.loja);}\nfunction canRequestEst(r){return !!r&&r.tipo==='DEV'&&r.status==='Concluída'&&r.estorno_ativo===false&&podeLoja('criar_estorno',r.loja);}\nfunction canEditEstDev815(r){return !!r&&r.tipo==='EST'&&['Em andamento','Aguardando Financeiro'].includes(r.status)&&podeLoja('consultar',r.loja)&&podeLoja('editar_dev_trc',r.loja)&&podeLoja('criar_estorno',r.loja);}\nfunction canFinishPdf(r){return !!r&&r.tipo==='EST'&&r.status==='Aguardando Financeiro'&&podeLoja('concluir_estorno',r.loja);}\nfunction canDownloadPdf(r){return !!r&&r.tipo==='EST'&&r.status==='Concluída'&&r.comprovante_disponivel===true&&podeLoja('consultar',r.loja);}\nfunction allowedCreationStores(){return temAcao('criar_dev_trc')?permissions.lojas.map(l=>l.rotulo):[];}\nfunction fiscalData(d,p){return d&&d.protocolo===p&&portalValidarNumeroFiscal(d.nfPedido)&&portalValidarNumeroFiscal(d.sequenciaCliente)&&typeof d.revisao==='string'&&/^[a-f0-9]{32}$/.test(d.revisao);}\nfunction estPayload(){if(!estSelected)throw Error('Reabra a solicitação de estorno.');const {r,d}=estSelected,nf=$('estNF').value,seq=$('estSEQ').value,nfDev=$('estNFDev').value,unpaid=$('estNaoPago').checked,motivo=$('estMotivo').value.trim(),obs=$('estObs').value;\n if(![nf,seq,nfDev].every(v=>/^[0-9]{1,12}$/.test(v)))throw Error('NF do pedido, NF da devolução e SEQ são obrigatórias (até 12 dígitos).');\n if((!d.nfPendente&&nf!==d.nfPedido)||(!d.seqPendente&&seq!==d.sequenciaCliente))throw Error('Os dados herdados não podem ser alterados.');\n if(!motivo||motivo.length>500||obs.length>2000)throw Error('Confira motivo e observações.');\n let pag='Não pago (Compra cancelada)',vp='R$ 0,00 (Não pago)',vd=vp;\n if(!unpaid){pag=$('estPagamento').value;if(!['Crédito','PIX','PicPay','POS (Alimentação/Refeição)'].includes(pag))throw Error('Selecione a forma de pagamento.');const a=portalInterpretarValorEstorno($('estValorPedido').value),b=portalInterpretarValorEstorno($('estValorDevolvido').value);if(b.cents>a.cents)throw Error('O valor do estorno não pode superar o valor do pedido.');vp=a.text;vd=b.text;}\n return {p_protocolo:r.protocolo,p_revisao:d.revisao,p_dados:{nfPedido:nf,sequenciaCliente:seq,nfDevolucao:nfDev,pedidoNaoPago:unpaid,formaPagamento:pag,valorPedido:vp,valorDevolvido:vd,motivo,observacao:obs}};\n}", antigo);
vm.runInContext(util + '\n' + ler('../solicitacoes/regras-operacionais.js'), novo);
const call = (ctx,n,...args) => vm.runInContext(n,ctx)(...args);
const resultado = fn => { try { return {ok:true,valor:fn()}; } catch(e) { return {ok:false,erro:e.message}; } };
const igual = (a,b) => assert.equal(JSON.stringify(a),JSON.stringify(b));
const operacoes = [["canForward","portalPodeEncaminharFinanceiro"],["canEditFiscal","portalPodeEditarFiscal"],["canConvert","portalPodeEditarDevolucaoTroca"],["canRequestEst","portalPodeSolicitarEstorno"],["canEditEstDev815","portalPodeEditarEstorno"],["canFinishPdf","portalPodeConcluirEstorno"],["canDownloadPdf","portalPodeBaixarComprovante"]];
const permissoes = ['encaminhar_financeiro','editar_dev_trc','criar_estorno','consultar','concluir_estorno'];

test('operações preservam tipos, situações, vínculos, comprovantes e permissões por loja',()=>{
  for(const tipo of ['DEV','TRC','EST','desconhecido']) for(const status of ['Em andamento','Aguardando Financeiro','Concluída','Cancelada','Rejeitada']) for(const flag of [true,false,null,undefined]) for(const loja of ['A','B']) for(const mask of [0,31,1,2,4,8,16,14,12,10,6]) {
    const r={tipo,status,loja,dev_vinculada:flag,estorno_ativo:flag,comprovante_disponivel:flag};
    const conceder=(acao,l)=>l==='A'&&Boolean(mask&(1<<permissoes.indexOf(acao)));
    antigo.podeLoja=conceder;
    for(const [a,b] of operacoes) igual(call(novo,b,r,conceder),call(antigo,a,r));
  }
  for(const r of [null,undefined,{}]) {
    antigo.podeLoja=()=>false;
    for(const [a,b] of operacoes) igual(call(novo,b,r,antigo.podeLoja),call(antigo,a,r));
  }
});

test('lojas de criação preservam escopo e ordem',()=>{
  for(const permitir of [true,false]) for(const permissions of [null,{lojas:[]},{lojas:[{rotulo:'Loja 9'},{rotulo:'Loja 1'}]}]){
    antigo.temAcao=()=>permitir; antigo.permissions=permissions;
    igual(resultado(()=>call(novo,'portalLojasCriacaoSolicitacoes',antigo.temAcao,permissions)),resultado(()=>call(antigo,'allowedCreationStores')));
  }
});

test('validação fiscal preserva identidade, números e revisão',()=>{
  const d={protocolo:'DEV-1',nfPedido:'001',sequenciaCliente:'002',revisao:'a'.repeat(32)};
  for(const v of [null,undefined,{},d,{...d,nfPedido:''},{...d,sequenciaCliente:'1234567890123'},{...d,nfPedido:1},{...d,revisao:'x'},{...d,revisao:null}]) for(const p of ['DEV-1','DEV-2']){
    igual(call(novo,'portalValidarDadosFiscais',v,p),call(antigo,'fiscalData',v,p));
  }
});

test('dados de estorno preservam valores, pagamento, limites e campos herdados',()=>{
  const r={protocolo:'DEV-1'},d={revisao:'a'.repeat(32),nfPedido:'001',sequenciaCliente:'002',nfPendente:false,seqPendente:false};
  const valores={estNF:'001',estSEQ:'002',estNFDev:'003',estNaoPago:false,estMotivo:' Produto devolvido ',estObs:' Observação ',estPagamento:'PIX',estValorPedido:'100,00',estValorDevolvido:'25,50'};
  const variacoes=[{}, {estNaoPago:true,estPagamento:'inválido',estValorPedido:'inválido'}, {estNF:''}, {estNF:'004'}, {estSEQ:'004'}, {estNFDev:'1234567890123'}, {estMotivo:' '}, {estMotivo:'x'.repeat(501)}, {estObs:'x'.repeat(2001)}, {estValorPedido:'0,00'}, {estValorDevolvido:'100,01'}, {estValorDevolvido:'100,00'}, {estValorPedido:'1.234,56',estValorDevolvido:'1.000,00'}, {estValorDevolvido:'25.50'}, ...['Crédito','PicPay','POS (Alimentação/Refeição)','inválido'].map(estPagamento=>({estPagamento}))];
  for(const selecionado of [null,{r,d},{r,d:{...d,nfPendente:true,seqPendente:true}}]) for(const v of variacoes){
    const dados={...valores,...v};
    const obter=k=>({value:dados[k],checked:dados[k]});
    antigo.estSelected=selecionado;antigo.$=obter;
    igual(resultado(()=>call(novo,'portalDadosEstorno',selecionado,obter)),resultado(()=>call(antigo,'estPayload')));
  }
});

test('estorno rejeita NF zerada, mas preserva zeros à esquerda de notas válidas',()=>{
  const selecionado={r:{protocolo:'DEV-1'},d:{revisao:'a'.repeat(32),nfPedido:'',sequenciaCliente:'',nfPendente:true,seqPendente:true}};
  const valores={estNF:'000123',estSEQ:'0',estNFDev:'000456',estNaoPago:true,estMotivo:'Devolução',estObs:''};
  for(const v of [{estNF:'0'},{estNF:'000000'},{estNFDev:'0'},{estNFDev:'000000'}]){
    const dados={...valores,...v};
    assert.throws(()=>call(novo,'portalDadosEstorno',selecionado,k=>({value:dados[k],checked:dados[k]})),/diferentes de zero/);
  }
  const r=call(novo,'portalDadosEstorno',selecionado,k=>({value:valores[k],checked:valores[k]}));
  assert.equal(r.p_dados.nfPedido,'000123');
  assert.equal(r.p_dados.nfDevolucao,'000456');
  assert.equal(r.p_dados.sequenciaCliente,'0');
});
