import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ler=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const util=ler('../global/js/utilitarios.js');
const antigo=vm.createContext({}),novo=vm.createContext({});
// Referência congelada do controlador anterior (b22ee63).
vm.runInContext(util+'\n'+"function ent31Admin(){return (permissions?.perfil==='admin'||permissions?.escopo_global===true)&&temAcao('fechar_competencias')&&temAcao('consultar_entregas');}\nfunction ent31Error(e){return e.code==='42501'?'Operação não autorizada ou registro indisponível.':e.code==='40001'?'Os dados mudaram. Consulte novamente antes de confirmar.':e.code==='23514'?'Competência fechada, vazia ou inconsistente. Operação bloqueada.':e.message||'Falha na comunicação.';}\nfunction filtroRhDev2(){const m=$('rh-mes').value;if(!/^\\d{4}-(0[1-9]|1[0-2])$/.test(m))throw Error('Informe o mês de referência.');const [y,n]=m.split('-').map(Number);return {p_inicio:m+'-01',p_fim:m+'-'+String(new Date(Date.UTC(y,n,0)).getUTCDate()).padStart(2,'0'),p_loja:$('rh-loja').value||null,p_entregador_id:null};}\nfunction filtroPdfDev2(){return {p_inicio:$('pdf-inicio').value,p_fim:$('pdf-fim').value,p_loja:$('pdf-loja').value||null,p_entregador_id:$('pdf-entregador').value||null};}\nfunction exclusaoAnterior(row,d){if(!d||d.id!==row.id||d.loja!==row.loja||!/^\\d{4}-\\d{2}-\\d{2}$/.test(d.data??'')||! /^[a-f0-9]{32}$/.test(d.revisao??'')||typeof d.competenciaFechada!=='boolean'||!portalValidarNumeroEntrega(d.quantidade,true)||!portalValidarNumeroEntrega(d.comissao))throw Error('Resposta de exclusão inválida.');}\nfunction resultadoExclusaoAnterior(ctx,d){if(d?.sucesso!==true||d.arquivado!==true||d.id!==ctx.id)throw Error('Resposta de exclusão não confirmada.');}\nfunction resultadoFechamentoAnterior(d){if(d?.sucesso!==true||d.fechada!==true)throw Error('Fechamento não confirmado.');}\nfunction competenciaAnterior(d,mes,admin){if(!d||d.mes!==mes||typeof d.fechada!=='boolean')throw Error('Resposta de competência inválida.');\n if(admin&&(!portalValidarNumeroEntrega(d.totalLancamentos,true)||!portalValidarNumeroEntrega(d.totalEntregas,true)||!portalValidarNumeroEntrega(d.totalMotoristas,true)||!portalValidarNumeroEntrega(d.totalComissao)||typeof d.integra!=='boolean'||!(d.revisao===null||/^[a-f0-9]{32}$/.test(d.revisao??''))))throw Error('Resumo de competência inválido.');\nreturn admin&&!d.fechada&&d.integra&&Number(d.totalLancamentos)>0&&Number(d.totalComissao)>0&&typeof d.revisao==='string';}\nfunction relatorioAnterior(d,p){if(!d||!Array.isArray(d.registros)||d.registros.length>15000||Number(d.lancamentos)!==d.registros.length)throw Error('Resposta de relatório inválida.');const rows=d.registros.map(r=>{if(!r||r.data<p.p_inicio||r.data>p.p_fim||!podeLoja('emitir_relatorios',r.loja)||!podeLoja('consultar_entregas',r.loja)||(p.p_loja&&p.p_loja!==r.loja)||(p.p_entregador_id&&p.p_entregador_id!==r.entregador_id)||!['quantidade','tarifa_unitaria','valor_comissao'].every(k=>portalValidarNumeroEntrega(r[k])))throw Error('Registro inválido ou fora do escopo.');return {id:r.id,data:r.data,loja:r.loja,entregadorId:r.entregador_id,chapa:String(r.entregador_chapa??''),nome:r.entregador_nome,funcao:r.funcao,quantidade:Number(r.quantidade),tarifa:Number(r.tarifa_unitaria),comissao:Number(r.valor_comissao),lancadoPor:String(r.lancado_por??''),observacao:String(r.observacao??'')};});devRelatorios.conferirHistorico(rows,true);const sum=devRelatorios.resumir(rows,true,true);if(sum.registros!==Number(d.lancamentos)||sum.centavos!==Math.round(Number(d.comissao)*100)||sum.motoristas+sum.ajudantes!==Number(d.entregas))throw Error('Totais divergentes. Atualize e confira os dados.');return {d,rows,sum};}\nfunction rh57Montar(d,f,preview=false){\n if(!d||!Array.isArray(d.registros)||d.registros.length>15000||Number(d.lancamentos)!==d.registros.length)throw Error('Resposta de exportação inválida.');\n const mes=f.p_inicio.slice(0,7);if(mes!==f.p_fim.slice(0,7))throw Error('Para o Excel do RH, selecione datas de uma única competência.');\n const rows=d.registros.map(r=>{if(!r||r.data<f.p_inicio||r.data>f.p_fim||!podeLoja('emitir_relatorios',r.loja)||!podeLoja('consultar_entregas',r.loja)||(f.p_loja&&r.loja!==f.p_loja)||(f.p_entregador_id&&r.entregador_id!==f.p_entregador_id)||!['quantidade','tarifa_unitaria','valor_comissao'].every(k=>portalValidarNumeroEntrega(r[k])))throw Error('Registro de exportação inválido.');return {id:r.id,data:r.data,loja:r.loja,entregadorId:r.entregador_id,chapa:String(r.entregador_chapa??''),nome:r.entregador_nome,funcao:r.funcao,quantidade:Number(r.quantidade),tarifa:Number(r.tarifa_unitaria),comissao:Number(r.valor_comissao),lancadoPor:String(r.lancado_por??''),observacao:String(r.observacao??'')};});\n const res=devRH.consolidar(rows,mes,f.p_loja||'',true);if(res.registros!==rows.length||res.total!==Math.round(Number(d.comissao)*100)||res.motoristas+res.ajudantes!==Number(d.entregas))throw Error('Totais de exportação divergentes.');return preview?res:devRH.excel(res);\n}",antigo);
vm.runInContext(util+'\n'+ler('../entregas/competencias-relatorios.js'),novo);
const call=(ctx,n,...args)=>vm.runInContext(n,ctx)(...args);
const resultado=fn=>{try{return {ok:true,valor:fn()};}catch(e){return {ok:false,erro:e.message};}};
const igual=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
const comparar=(a,b)=>igual(resultado(a),resultado(b));
test('permissões globais e mensagens preservadas',()=>{
  for(const permissions of [null,{perfil:'admin'},{perfil:'atendimento',escopo_global:true},{perfil:'atendimento',escopo_global:false}])for(const a of [true,false])for(const b of [true,false]){
    const temAcao=k=>k==='fechar_competencias'?a:b;
    Object.assign(antigo,{permissions,temAcao});
    igual(call(novo,'portalPodeFecharCompetencia',permissions,temAcao),call(antigo,'ent31Admin'));
  }
  for(const code of ['42501','40001','23514','22023',null])for(const message of ['', 'Teste']){
    igual(call(novo,'portalMensagemErroCompetencia',{code,message}),call(antigo,'ent31Error',{code,message}));
  }
});
const mes='2026-01-01', rev='a'.repeat(32),comp={mes,fechada:false,integra:true,totalLancamentos:2,totalEntregas:10,totalMotoristas:5,totalComissao:'25.00',revisao:rev};
test('competência mantém validação, integridade e condição de fechamento',()=>{
  for(const admin of [true,false])for(const d of [null,{},comp,{...comp,mes:'2026-02-01'},{...comp,fechada:null},{...comp,fechada:true},{...comp,integra:false},{...comp,integra:null},{...comp,revisao:null},{...comp,revisao:'x'},{...comp,totalLancamentos:0},{...comp,totalComissao:0},{...comp,totalMotoristas:-1},{...comp,totalEntregas:1.5}]){
    comparar(()=>{call(novo,'portalValidarCompetencia',d,mes,admin);return call(novo,'portalCompetenciaPronta',d,admin);},()=>call(antigo,'competenciaAnterior',d,mes,admin));
  }
});
test('exclusão e fechamento preservam identidade e confirmação do servidor',()=>{
  const r={id:'r1',loja:'Loja 9'},d={...r,data:mes,revisao:rev,competenciaFechada:false,quantidade:5,comissao:'12.50'};
  for(const v of [null,{},d,{...d,id:'r2'},{...d,loja:'Loja 1'},{...d,data:'x'},{...d,revisao:'x'},{...d,competenciaFechada:true},{...d,competenciaFechada:null},{...d,quantidade:1.5},{...d,comissao:-1}]){
    comparar(()=>call(novo,'portalValidarExclusaoEntrega',r,v),()=>call(antigo,'exclusaoAnterior',r,v));
  }
  for(const v of [null,{}, {sucesso:true,arquivado:true,id:r.id,fechada:true},{sucesso:false,arquivado:true,id:r.id,fechada:true},{sucesso:true,arquivado:false,id:r.id,fechada:false},{sucesso:true,arquivado:true,id:'r2'}]){
    comparar(()=>call(novo,'portalValidarResultadoExclusaoEntrega',r,v),()=>call(antigo,'resultadoExclusaoAnterior',r,v));
    comparar(()=>call(novo,'portalValidarResultadoFechamento',v),()=>call(antigo,'resultadoFechamentoAnterior',v));
  }
});
test('filtros de relatório e RH mantêm competências e calendário',()=>{
  for(const m of ['','2024-02','2025-02','2026-12','2026-13','2026-1'])for(const loja of ['', 'Loja 9']){
    const dados={'rh-mes':m,'rh-loja':loja,'pdf-inicio':'2026-01-01','pdf-fim':'2026-01-31','pdf-loja':loja,'pdf-entregador':'e1'};
    const obter=k=>({value:dados[k]});antigo.$=obter;
    comparar(()=>call(novo,'portalFiltroRhEntregas',obter),()=>call(antigo,'filtroRhDev2'));
    igual(call(novo,'portalFiltroPdfEntregas',obter),call(antigo,'filtroPdfDev2'));
  }
});
test('relatórios preservam escopo, normalização, totais e chamadas de consolidação',()=>{
  const f={p_inicio:mes,p_fim:'2026-01-31',p_loja:null,p_entregador_id:null};
  const r={id:'r1',data:'2026-01-15',loja:'Loja 9',entregador_id:'e1',entregador_chapa:1,entregador_nome:'Teste',funcao:'Motorista',quantidade:'5',tarifa_unitaria:'2.50',valor_comissao:'12.50'};
  const d={registros:[r],lancamentos:1,comissao:'12.50',entregas:5};
  for(const filtro of [f,{...f,p_loja:'Loja 1'},{...f,p_entregador_id:'e2'},{...f,p_fim:'2026-02-28'}])for(const data of [null,{},d,{...d,lancamentos:2},{...d,comissao:99},{...d,entregas:99},{...d,registros:[null]},{...d,registros:[{...r,data:'2025-12-31'}]},{...d,registros:[{...r,quantidade:-1}]}])for(const permitir of [true,false])for(const preview of [true,false]){
    const a=[],b=[];
    const ambiente=log=>{
      const sum=rows=>({registros:rows.length,motoristas:rows.reduce((n,r)=>n+r.quantidade,0),ajudantes:0,centavos:rows.reduce((n,r)=>n+Math.round(r.comissao*100),0)});
      return {pode:(acao,loja)=>{log.push([acao,loja]);return permitir;},rel:{conferirHistorico:(...args)=>log.push(['conferir',...args]),resumir:(rows,...args)=>{log.push(['resumir',rows,...args]);return sum(rows);}},rh:{consolidar:(rows,...args)=>{log.push(['consolidar',rows,...args]);const s=sum(rows);return {...s,total:s.centavos};},excel:res=>{log.push(['excel',res]);return {planilha:res};}}};
    };
    const x=ambiente(a),y=ambiente(b);
    Object.assign(antigo,{podeLoja:x.pode,devRelatorios:x.rel,devRH:x.rh});
    comparar(()=>call(novo,'portalMontarRelatorioEntregas',data,filtro,y.pode,y.rel),()=>call(antigo,'relatorioAnterior',data,filtro));
    comparar(()=>call(novo,'portalMontarRelatorioRh',data,filtro,preview,y.pode,y.rh),()=>call(antigo,'rh57Montar',data,filtro,preview));
    igual(b,a);
  }
});


test('fechamento mensal v2 exige autorização, revisão e escopo coerentes',()=>{
 const d={mes:'2026-12-01',loja:'Loja A',fechada:false,global:false,parcial:false,podeFechar:true,podeReabrir:false,integra:true,totalLancamentos:2,totalMotoristas:5,totalComissao:7,totalInconsistencias:0,inconsistencias:[],historico:[],revisao:'a'.repeat(32)};
 const validar=vm.runInContext('portalValidarFechamentoMensal',novo);
 assert.equal(validar(d,d.mes,d.loja),d);
 for(const alteracao of [{parcial:true},{fechada:true},{totalInconsistencias:1},{revisao:null},{loja:'Loja B'}]) assert.throws(()=>validar({...d,...alteracao},d.mes,d.loja),/inválida/);
 assert.throws(()=>validar({...d,podeFechar:false,podeReabrir:true,global:true,fechada:true,revisaoFechamento:'b'.repeat(32)},d.mes,d.loja));
});
test('situação do relatório não declara fechamento indevidamente',()=>{
 const situacao=vm.runInContext('portalSituacaoRelatorioMensal',novo);
 const d={mes:'2026-12-01',loja:null,situacao:'Parcialmente fechada',lojas:2,fechadas:1,consultadoEm:'2026-12-11T12:00:00Z'};
 assert.match(situacao(d,d.mes,null),/^Parcialmente fechada/);
 assert.throws(()=>situacao({...d,situacao:'Fechada'},d.mes,null));
 const res=vm.runInContext('portalIdentificarRelatorioMensal',novo)({assunto:'Relatório',corpo:'Olá,\nTexto',resumo:[['Coluna']]},situacao(d,d.mes,null));
 assert.match(res.corpo,/Situação da competência/);
 assert.equal(res.resumo.at(-1)[0],'SITUAÇÃO DA COMPETÊNCIA');
});
