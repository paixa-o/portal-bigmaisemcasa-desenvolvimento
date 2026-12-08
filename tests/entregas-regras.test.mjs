import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const util=ler('../global/js/utilitarios.js');
const antigo=vm.createContext({}),novo=vm.createContext({});
// Referência congelada do controlador anterior (fd75038).
vm.runInContext(util+'\n'+"function entReadFilters(){const inicio=$('entInicio').value,fim=$('entFim').value,loja=$('entLoja').value||null,id=$('entId').value.trim()||null;\n if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(inicio)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(fim)||inicio<'2000-01-01'||fim>'2100-12-31'||fim<inicio||(Date.parse(fim)-Date.parse(inicio))/86400000>365)throw new Error('Informe um período válido de até 366 dias.');\n return {p_inicio:inicio,p_fim:fim,p_loja:loja,p_entregador_id:id,p_limite:10};}\nfunction entValidate(d){if(!d||!Array.isArray(d.registros)||d.registros.length>10||!Array.isArray(d.lojas)||!d.lojas.every(x=>typeof x==='string')||!portalValidarNumeroEntrega(d.totalLancamentos,true)||!portalValidarNumeroEntrega(d.totalEntregas,true)||!portalValidarNumeroEntrega(d.totalMotoristas,true)||!portalValidarNumeroEntrega(d.totalComissao)||!(d.proximoCursor===null||(typeof d.proximoCursor?.id==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(d.proximoCursor?.data||'')))||d.registros.some(r=>!r||typeof r.id!=='string'||typeof r.entregador_id!=='string'||typeof r.loja!=='string'||!d.lojas.includes(r.loja)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(r.data||'')||!portalValidarNumeroEntrega(r.quantidade,true)||!portalValidarNumeroEntrega(r.tarifa_unitaria)||!portalValidarNumeroEntrega(r.valor_comissao)))throw new Error('Resposta de entregas inválida. Confira o SQL 26.');}\nfunction entResumo(d,f){const individual=!!f.p_entregador_id;return {quantidade:Number(individual?d.totalEntregas:d.totalMotoristas),rotulo:individual?'Entregas do entregador':'Quantidade de entregas',descricao:individual?'Soma das quantidades lançadas para o entregador selecionado.':'Soma das entregas dos motoristas, sem duplicar a participação dos ajudantes',escopo:'Totais de '+f.p_inicio.split('-').reverse().join('/')+' a '+f.p_fim.split('-').reverse().join('/')+' · '+(f.p_loja||'Todas as lojas autorizadas')+(individual?' · '+(histPeopleDev2.get(f.p_entregador_id)||f.p_entregador_id):'')};}\nfunction entFiltroInclui(f,p,loja){return p.p_data>=f.p_inicio&&p.p_data<=f.p_fim&&(!f.p_loja||f.p_loja===loja)&&(!f.p_entregador_id||f.p_entregador_id===p.p_entregador_id);}\nfunction entEdPayload(ctx){\n const data=$('entEdData').value,loja=$('entEdLoja').value,choice=entCatalog.find(x=>portalChaveEntregador(x)===$('entEdPessoa').value),id=choice?.id,q=Number($('entEdQtd').value),obs=$('entEdObs').value;\n if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(data)||data<'2000-01-01'||data>'2100-12-31'||!entLojas.includes(loja)||!entCatalog.some(x=>x.id===id)||!Number.isInteger(q)||q<1||q>10000||obs.length>1000||/[\\x00-\\x1f\\x7f<>]/.test(obs)||/^[=+@-]/.test(obs.trim()))throw Error('Confira os dados. Quantidade inteira de 1 a 10.000; observação sem fórmulas, controles ou HTML.');\n const p={p_data:data,p_entregador_id:id,p_quantidade:q,p_observacao:obs,p_atuacao:choice.funcao};\n if(ctx.original){if(loja!==ctx.original.loja)throw Error('A loja não pode ser alterada.');return {...p,p_id:ctx.original.id,p_revisao:ctx.original.revisao};}\n return {...p,p_chave:ctx.key,p_loja:loja};\n}\nfunction entTarifaPreview(){\n const selected=entCatalog.find(x=>portalChaveEntregador(x)===$('entEdPessoa').value);\n const original=entEditor?.original;\n if(!selected)return null;\n const tarifa=Number(original&&original.entregador_id===selected.id&&original.funcao===selected.funcao?original.tarifa_unitaria:selected.tarifa);\n return Number.isFinite(tarifa)&&tarifa>0&&tarifa<=10000?tarifa:null;\n}\nfunction minValidate(d,f){const date=v=>typeof v==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(v)&&v>=f.p_inicio&&v<=f.p_fim;const id=v=>typeof v==='string'&&v.length>0&&v.length<=120;const e=d?.entregador;\n if(!e||typeof e.nome!=='string'||typeof e.chapa!=='string'||typeof e.funcao!=='string'||!Array.isArray(d.registros)||d.registros.length>10||!portalValidarNumeroEntrega(d.totalLancamentos,true)||!portalValidarNumeroEntrega(d.totalEntregas,true)||!portalValidarNumeroEntrega(d.totalComissao)||!(d.proximoCursor===null||(date(d.proximoCursor?.data)&&id(d.proximoCursor?.id)))||d.registros.some(r=>!r||!id(r.id)||!date(r.data)||typeof r.loja!=='string'||typeof r.funcao!=='string'||typeof r.competencia_fechada!=='boolean'||!portalValidarNumeroEntrega(r.tarifa_unitaria)||!portalValidarNumeroEntrega(r.quantidade,true)||!portalValidarNumeroEntrega(r.valor_comissao)))throw Error('Resposta individual inválida. Confira o SQL 32.');}\nfunction validaRelFiltroDev2(f){if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(f.p_inicio)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(f.p_fim)||f.p_inicio<'2000-01-01'||f.p_fim>'2100-12-31'||f.p_fim<f.p_inicio||(Date.parse(f.p_fim)-Date.parse(f.p_inicio))/86400000>365)throw Error('Informe um período válido de até 366 dias.');return {p_inicio:f.p_inicio,p_fim:f.p_fim,p_loja:f.p_loja||null,p_entregador_id:f.p_entregador_id||null};}",antigo);
vm.runInContext(util+'\n'+ler('../entregas/regras-operacionais.js'),novo);
const call=(ctx,n,...args)=>vm.runInContext(n,ctx)(...args);
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message};}};
const igual=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const comparar=(a,b)=>igual(resultado(a),resultado(b));
const f={p_inicio:'2026-01-01',p_fim:'2026-01-31',p_loja:null,p_entregador_id:null};
const r={id:'r1',entregador_id:'e1',loja:'Loja 9',data:'2026-01-15',quantidade:5,tarifa_unitaria:'2.50',valor_comissao:'12.50',funcao:'Motorista',competencia_fechada:false};
const d={registros:[r],lojas:['Loja 9'],totalLancamentos:2,totalEntregas:10,totalMotoristas:5,totalComissao:'25.00',proximoCursor:null,entregador:{nome:'Teste',chapa:'001',funcao:'Motorista'}};

test('períodos de consulta e relatório preservam limites, campos e normalização',()=>{
  for(const inicio of ['','1999-12-31','2000-01-01','2024-02-29','2026-01-01','2100-12-31'])for(const fim of ['','2024-02-29','2026-01-31','2026-12-31','2027-01-01','2101-01-01'])for(const loja of ['','Loja 9'])for(const id of ['',' e1 ']){
    const campos={entInicio:inicio,entFim:fim,entLoja:loja,entId:id};
    antigo.$=k=>({value:campos[k]});
    comparar(()=>call(novo,'portalLerFiltrosEntregas',antigo.$),()=>call(antigo,'entReadFilters'));
    const dados={p_inicio:inicio,p_fim:fim,p_loja:loja,p_entregador_id:id};
    comparar(()=>call(novo,'portalValidarFiltroRelatorioEntregas',dados),()=>call(antigo,'validaRelFiltroDev2',dados));
  }
});
test('respostas gerais e individuais preservam contratos de registros, cursores e totais',()=>{
  const variants=[null,{},d,{...d,registros:[]},{...d,registros:Array(11).fill(r)},{...d,lojas:[]},{...d,entregador:null},{...d,proximoCursor:{id:'x',data:'2026-01-12'}},{...d,proximoCursor:{id:'x',data:'2026-02-12'}},{...d,proximoCursor:{}},...['totalLancamentos','totalEntregas','totalMotoristas','totalComissao'].flatMap(k=>[-1,1.5,'10',null].map(v=>({...d,[k]:v}))),...['id','entregador_id','loja','data','quantidade','tarifa_unitaria','valor_comissao','funcao','competencia_fechada'].flatMap(k=>[null,{},'x',-1].map(v=>({...d,registros:[{...r,[k]:v}]})))];
  for(const v of variants){
    comparar(()=>call(novo,'portalValidarConsultaEntregas',v),()=>call(antigo,'entValidate',v));
    comparar(()=>call(novo,'portalValidarConsultaIndividual',v,f),()=>call(antigo,'minValidate',v,f));
  }
});
test('totais e inclusão no filtro preservam distinção entre motorista e ajudante',()=>{
  const pessoas=new Map([['e1','Pessoa Teste']]);antigo.histPeopleDev2=pessoas;
  for(const loja of [null,'Loja 9','Loja 1'])for(const id of [null,'e1','e2']){
    const filtro={...f,p_loja:loja,p_entregador_id:id};
    igual(call(novo,'portalResumoEntregas',d,filtro,pessoas),call(antigo,'entResumo',d,filtro));
    for(const data of ['2025-12-31','2026-01-01','2026-01-31','2026-02-01'])for(const pessoa of ['e1','e2'])for(const l of ['Loja 9','Loja 1']){
      const p={p_data:data,p_entregador_id:pessoa};
      igual(call(novo,'portalFiltroIncluiEntrega',filtro,p,l),call(antigo,'entFiltroInclui',filtro,p,l));
    }
  }
});
const catalogo=[{id:'e1',funcao:'Motorista',tarifa:'3.00'},{id:'e1',funcao:'Ajudante',tarifa:'1.50'},{id:'e2',funcao:'Motorista',tarifa:'0'}];
const lojas=['Loja 9','Loja 1'];
const campos={entEdData:'2026-01-15',entEdLoja:'Loja 9',entEdPessoa:'e1|Motorista',entEdQtd:'5',entEdObs:'Observação'};
test('lançamentos preservam validações, atuação e identidade na edição',()=>{
  const variants=[{},...['','0','1','1.5','10000','10001','-1'].map(entEdQtd=>({entEdQtd})),...['',' texto ','=1',' +1','@x','-x','<b>','a\nb','a'.repeat(1001)].map(entEdObs=>({entEdObs})),{entEdLoja:'Loja 1'},{entEdLoja:'Outra'},{entEdPessoa:'e1|Ajudante'},{entEdPessoa:'x'},{entEdData:'1999-12-31'}];
  for(const ctx of [{key:'teste'},{original:{...r,revisao:'a'.repeat(32)}}])for(const v of variants){
    const dados={...campos,...v},obter=k=>({value:dados[k]});
    Object.assign(antigo,{$:obter,entCatalog:catalogo,entLojas:lojas});
    comparar(()=>call(novo,'portalDadosLancamentoEntrega',ctx,obter,catalogo,lojas),()=>call(antigo,'entEdPayload',ctx));
  }
});
test('prévia de tarifa preserva valor histórico apenas para a mesma atuação',()=>{
  for(const editor of [null,{original:r},{original:{...r,tarifa_unitaria:'0'}},{original:{...r,tarifa_unitaria:'10001'}}])for(const pessoa of ['e1|Motorista','e1|Ajudante','e2|Motorista','x']){
    const obter=()=>({value:pessoa});Object.assign(antigo,{$:obter,entCatalog:catalogo,entEditor:editor});
    igual(call(novo,'portalTarifaLancamentoEntrega',obter,catalogo,editor),call(antigo,'entTarifaPreview'));
  }
});
