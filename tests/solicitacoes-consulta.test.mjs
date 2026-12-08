import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const antigo = vm.createContext({});
const novo = vm.createContext({});
// Referência congelada do controlador anterior (b6dcadd).
vm.runInContext("function currentFilters(){return {p_loja:$('loja').value||null,p_tipo:$('tipo').value||null,p_status:$('status').value||null,p_limite:10,p_busca:$('busca-sol').value.trim()||null};}\nfunction filtrosPendentes59(){const f=currentFilters();return !!filters&&['p_loja','p_tipo','p_status','p_busca'].some(k=>f[k]!==filters[k]);}\nfunction syncBuscaManual59(){const pendente=filtrosPendentes59();$('estado-edicao').textContent=pendente&&!busy?'Pesquisa alterada. Pressione Enter ou clique em Buscar para aplicar.':'';$('anterior').disabled=busy||pendente||cursors.length<2;$('proxima').disabled=busy||pendente||!next;}\nfunction normalizarAnterior(newFilters){const f={...newFilters,p_limite:10,p_busca:newFilters?.p_busca||null};return f;}\nfunction parametrosAnterior(f,newCursors){return {...f,p_antes:newCursors.at(-1)};}\nfunction aplicarAnterior(){$('loja').value=filters.p_loja||'';$('tipo').value=filters.p_tipo||'';$('status').value=filters.p_status||'';$('busca-sol').value=filters.p_busca||'';}\nfunction validarAnterior(data){if(!data||!Array.isArray(data.registros)||data.registros.length>10||!(data.proximo_cursor===null||typeof data.proximo_cursor==='string')||!Number.isSafeInteger(data.total_filtrado)||data.total_filtrado<0||!data.indicadores||!['total','andamento','concluidas','canceladas'].every(k=>Number.isSafeInteger(data.indicadores[k])&&data.indicadores[k]>=0))throw Error('Formato inesperado da consulta. Confira a função de histórico 59.');}\nfunction elegiveisAnterior(data){if(!Array.isArray(data?.registros)||!Number.isSafeInteger(data.total_filtrado)||data.registros.some(r=>!canRequestEst(r)))throw Error('Resposta de elegibilidade inválida.');}\nfunction valorAnterior(r,field){let val=r[field]==null?'—':String(r[field]);if(field==='itens')val=r.tipo==='EST'?(r.valor_estorno||'—'):r.compra_inteira&&!r.itens?'Compra inteira':`${r.itens??0} ${r.itens===1?'item':'itens'}`;return val;}\nfunction indicadoresAnterior(data,ms){$('vazio').textContent='Nenhuma solicitação encontrada.';$('vazio').hidden=data.registros.length!==0;$('pagina').textContent=`Página ${cursors.length} de ${Math.max(1,Math.ceil(data.total_filtrado/10))}`;$('solTotalFiltro59').textContent=`${data.total_filtrado.toLocaleString('pt-BR')} registro(s) no filtro`;$('tempoConsulta').textContent=`Consulta: ${ms} ms`;for(const [id,k] of [['total','total'],['solAndamento59','andamento'],['solConcluidas59','concluidas'],['solCanceladas59','canceladas']])$(id).textContent=data.indicadores[k].toLocaleString('pt-BR');}", antigo);
vm.runInContext(readFileSync(new URL('../solicitacoes/consulta.js', import.meta.url),'utf8'), novo);
const call = (ctx,n,...args)=>vm.runInContext(n,ctx)(...args);
const igual=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message};}};
const campos=['loja','tipo','status','busca-sol','estado-edicao','anterior','proxima','vazio','pagina','solTotalFiltro59','tempoConsulta','total','solAndamento59','solConcluidas59','solCanceladas59'];
function ambiente(values={}){
  const estado=Object.fromEntries(campos.map(k=>[k,{value:values[k]??'',textContent:'',disabled:false,hidden:false}]));
  return {estado,obter:k=>estado[k]};
}
const filtros={p_loja:'Loja 9',p_tipo:'DEV',p_status:'Em andamento',p_busca:'001',p_limite:10};

test('leitura, normalização, parâmetros e restauração de filtros preservam o contrato RPC',()=>{
  for(const l of ['', 'Loja 9'])for(const t of ['','DEV','TRC','EST'])for(const s of ['','Concluída'])for(const q of ['','   ','  001  ']){
    const a=ambiente({loja:l,tipo:t,status:s,'busca-sol':q}),b=ambiente({loja:l,tipo:t,status:s,'busca-sol':q});
    antigo.$=a.obter;
    igual(call(novo,'portalLerFiltrosSolicitacoes',b.obter),call(antigo,'currentFilters'));
  }
  for(const f of [null,undefined,{},filtros,{...filtros,p_limite:99,p_busca:''},{...filtros,p_busca:' '}]){
    const a=call(antigo,'normalizarAnterior',f),b=call(novo,'portalNormalizarFiltrosSolicitacoes',f);igual(b,a);
    for(const c of [[],[null],[null,'cursor-1'],[null,'a','b']])igual(call(novo,'portalParametrosConsultaSolicitacoes',b,c),call(antigo,'parametrosAnterior',a,c));
    const x=ambiente(),y=ambiente();antigo.$=x.obter;antigo.filters=a;
    call(antigo,'aplicarAnterior');call(novo,'portalAplicarFiltrosSolicitacoes',y.obter,b);igual(y.estado,x.estado);
  }
});

test('rascunho e paginação preservam estados de busca e bloqueios',()=>{
  for(const q of ['001',' 001 ','002',''])for(const f of [null,filtros,{...filtros,p_busca:null}])for(const busy of [true,false])for(const cursors of [[null],[null,'a']])for(const next of [null,'b','']){
    const values={loja:'Loja 9',tipo:'DEV',status:'Em andamento','busca-sol':q};
    const a=ambiente(values),b=ambiente(values);
    Object.assign(antigo,{$:a.obter,filters:f,busy,cursors,next});
    const pend=call(novo,'portalFiltrosSolicitacoesPendentes',call(novo,'portalLerFiltrosSolicitacoes',b.obter),f);
    igual(pend,call(antigo,'filtrosPendentes59'));
    call(antigo,'syncBuscaManual59');call(novo,'portalSincronizarBuscaSolicitacoes',b.obter,pend,busy,cursors,next);igual(b.estado,a.estado);
  }
});

const data={registros:[],proximo_cursor:null,total_filtrado:0,indicadores:{total:1000,andamento:200,concluidas:700,canceladas:100}};
test('validação de histórico preserva limites e formato de indicadores',()=>{
  const variants=[null,{},data,{...data,registros:null},{...data,registros:Array(11).fill({})},{...data,proximo_cursor:1},{...data,proximo_cursor:'a'},{...data,total_filtrado:-1},{...data,total_filtrado:0.5},{...data,total_filtrado:Number.MAX_SAFE_INTEGER+1},{...data,indicadores:null},...Object.keys(data.indicadores).flatMap(k=>[-1,0.5,'1',undefined].map(v=>({...data,indicadores:{...data.indicadores,[k]:v}})))];
  for(const d of variants)igual(resultado(()=>call(novo,'portalValidarHistoricoSolicitacoes',d)),resultado(()=>call(antigo,'validarAnterior',d)));
});
test('elegibilidade preserva checagem de cada devolução',()=>{
  const pode=r=>r?.tipo==='DEV'&&r.eligible===true;antigo.canRequestEst=pode;
  for(const d of [null,{},data,{...data,registros:[{tipo:'DEV',eligible:true}]},{...data,registros:[{tipo:'EST',eligible:true}]},{...data,registros:[null]},{...data,total_filtrado:1.5}]){
    igual(resultado(()=>call(novo,'portalValidarDevolucoesElegiveis',d,pode)),resultado(()=>call(antigo,'elegiveisAnterior',d)));
  }
});
test('texto de células e indicadores preservam valores e formatação',()=>{
  for(const tipo of ['DEV','TRC','EST'])for(const itens of [null,undefined,0,1,2,'1'])for(const compra_inteira of [false,true])for(const valor_estorno of ['',null,'R$ 1,00']){
    const r={tipo,itens,compra_inteira,valor_estorno,protocolo:'P1'};
    for(const field of ['itens','tipo','protocolo','cliente'])igual(call(novo,'portalValorCelulaSolicitacao',r,field),call(antigo,'valorAnterior',r,field));
  }
  for(const total of [0,1,10,11,1001])for(const registros of [[],[{}]])for(const cursors of [[null],[null,'a']]){
    const a=ambiente(),b=ambiente(),d={...data,total_filtrado:total,registros};
    Object.assign(antigo,{$:a.obter,cursors});
    call(antigo,'indicadoresAnterior',d,25);call(novo,'portalRenderizarIndicadoresSolicitacoes',b.obter,d,25,cursors);igual(b.estado,a.estado);
  }
});
