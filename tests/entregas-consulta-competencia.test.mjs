import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const ref="function minReadFilters() {\n  const a = $('minInicio').value,\n    b = $('minFim').value;\n  if (\n    !/^\\d{4}-\\d{2}-\\d{2}$/.test(a) ||\n    !/^\\d{4}-\\d{2}-\\d{2}$/.test(b) ||\n    a < '2000-01-01' ||\n    b > '2100-12-31' ||\n    b < a ||\n    (Date.parse(b) - Date.parse(a)) / 86400000 > 365\n  )\n    throw Error('Informe um período válido de até 366 dias.');\n  return { p_inicio: a, p_fim: b, p_limite: 10 };\n}\nfunction minPeriodo51() {\n  const d = new Date(),\n    ini = new Date(d.getFullYear(), d.getMonth(), 1),\n    fim = new Date(d.getFullYear(), d.getMonth() + 1, 0),\n    iso = (x) =>\n      `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;\n  return { p_inicio: iso(ini), p_fim: iso(fim), p_limite: 10 };\n}\nfunction entPreview() {\n  const t = entTarifaPreview(),\n    q = Number($('entEdQtd').value);\n  $('entEdTarifa').textContent = t === null ? '—' : entMoney.format(t);\n  $('entEdComissao').textContent =\n    t === null || !Number.isInteger(q) || q < 1 || q > 10000\n      ? '—'\n      : entMoney.format((Math.round(t * 100) * q) / 100);\n  $('entEdComissaoVisDev2').value =\n    $('entEdComissao').textContent === '—' ? 'R$ 0,00' : $('entEdComissao').textContent;\n}\nfunction displayEntComp(d, mes, admin) {\n  portalValidarCompetencia(d, mes, admin);\n  $('entCompEstado').hidden = false;\n  $('entCompEstado').textContent =\n    mes.slice(0, 7).split('-').reverse().join('/') + ' · ' + (d.fechada ? 'Fechada' : 'Aberta');\n  $('entCompResumo').hidden = !admin;\n  if (admin) {\n    $('entCompTotal').textContent = entInt.format(Number(d.totalLancamentos));\n    $('entCompQtd').textContent = entInt.format(Number(d.totalMotoristas));\n    $('entCompValor').textContent = entMoney.format(Number(d.totalComissao));\n  }\n  ent31Msg(\n    'entCompMsg',\n    d.fechada\n      ? admin && !d.integra\n        ? 'Competência fechada com divergência. Solicite conferência administrativa.'\n        : 'Competência fechada. Alterações bloqueadas.'\n      : admin && !d.integra\n        ? 'Competência vazia ou inconsistente. Fechamento indisponível.'\n        : admin\n          ? 'Confira os totais globais antes de fechar.'\n          : 'Competência aberta.',\n    admin && !d.integra\n  );\n  return portalCompetenciaPronta(d, admin);\n}";
const rules=ler('../entregas/regras-operacionais.js');
const rel=ler('../entregas/competencias-relatorios.js');
const eq=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const call=(c,n,...args)=>vm.runInContext(n,c)(...args);
const result=f=>{try{return {ok:true,valor:f()};}catch(e){return {ok:false,erro:e.message};}};
const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const integer=new Intl.NumberFormat('pt-BR');
function env(code,now,values={},tarifa=null){
  const nodes=new Map(),msgs=[];
  const obter=id=>{if(!nodes.has(id))nodes.set(id,{value:values[id]??'',textContent:'',hidden:false});return nodes.get(id);};
  const DateFixa=class extends Date{constructor(...a){super(...(a.length?a:[now]));}};
  const c=vm.createContext({Date:DateFixa,$:obter,entMoney:money,entInt:integer,entTarifaPreview:()=>tarifa,ent31Msg:(...a)=>msgs.push(a)});
  vm.runInContext(rules+'\n'+rel,c);
  vm.runInContext(code,c);
  c.portalValidarNumeroEntrega=(v,int=false)=>Number.isFinite(Number(v))&&Number(v)>=0&&(!int||Number.isInteger(Number(v)));
  return {c,nodes,msgs,obter,DateFixa};
}
test('consulta individual preserva datas, limites e paginação',()=>{
 for(const a of ['','1999-12-31','2024-02-29','2026-01-01','2026-12-31','2100-12-31'])for(const b of ['','2024-02-28','2024-03-01','2026-01-01','2026-12-31','2027-01-02','2101-01-01']){
  const x=env(ref,0,{minInicio:a,minFim:b}),y=env('',0,{minInicio:a,minFim:b});
  eq(result(()=>call(x.c,'minReadFilters')),result(()=>call(y.c,'portalLerFiltrosEntregaIndividual',y.obter)));
 }
});
test('período inicial preserva mês local, virada do ano e fevereiro bissexto',()=>{
 for(const date of ['2024-02-29T12:00:00','2025-02-01T12:00:00','2026-12-31T12:00:00','2027-01-01T12:00:00','2026-04-30T12:00:00']){
  const x=env(ref,date),y=env('',date);
  eq(call(x.c,'minPeriodo51'),call(y.c,'portalPeriodoAtualEntregaIndividual'));
 }
});
test('prévia preserva arredondamento, tarifa e quantidades inválidas',()=>{
 for(const tarifa of [null,0,0.1,2.35,3.999,10000])for(const q of ['','0','1','3','1.5','10000','10001','x']){
  const x=env(ref,0,{entEdQtd:q},tarifa),y=env('',0,{entEdQtd:q},tarifa);
  call(x.c,'entPreview');call(y.c,'portalPreviaComissaoEntrega',y.obter,()=>tarifa,money);
  eq([...x.nodes],[...y.nodes]);
 }
});
test('competência preserva estado, totais, bloqueios e mensagens',()=>{
 for(const admin of [true,false])for(const fechada of [true,false])for(const integra of [true,false])for(const total of [0,3])for(const rev of [null,'a'.repeat(32),'x']){
  const x=env(ref,0),y=env('',0);
  const d={mes:'2026-12',fechada,integra,totalLancamentos:total,totalEntregas:total,totalMotoristas:total,totalComissao:total*2.5,revisao:rev};
  eq(result(()=>call(x.c,'displayEntComp',d,'2026-12',admin)),result(()=>call(y.c,'portalExibirCompetencia',d,'2026-12',admin,y.obter,integer,money,(...a)=>y.msgs.push(a))));
  eq([...x.nodes],[...y.nodes]);eq(x.msgs,y.msgs);
 }
});
