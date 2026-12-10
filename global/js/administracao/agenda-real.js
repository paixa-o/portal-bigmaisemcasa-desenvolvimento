'use strict';

// Consulta operacional mínima. Nenhum registro privado é utilizado neste módulo.
function portalPeriodoAgendaReal(agora=new Date()){
  const partes=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(agora).map(p=>[p.type,p.value]));
  const inicio=[partes.year,partes.month,partes.day].join('-');
  const fim=new Date(inicio+'T00:00:00Z');fim.setUTCDate(fim.getUTCDate()+29);
  return {inicio,fim:fim.toISOString().slice(0,10)};
}
function portalDataAgendaValida(v){
  return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
}
function portalValidarFiltroAgenda(f,contexto){
  if(!portalDataAgendaValida(f.inicio)||!portalDataAgendaValida(f.fim)||f.fim<f.inicio||
     Date.parse(f.fim)-Date.parse(f.inicio)>366*86400000||!['todos','evento','ferias','folga'].includes(f.categoria)||
     (f.loja&&!contexto.lojas.some(l=>l.id===f.loja)))throw Error('Confira o período (até 367 dias), a loja e a categoria.');
  return {p_inicio:f.inicio,p_fim:f.fim,p_loja:f.loja||null,p_categoria:f.categoria};
}
function portalValidarAgendaReal(d,f,contexto){
  const permitidos=['reuniao','alinhamento','treinamento','reconhecimento','compromisso','demanda'];
  const freq=['unica','diaria','semanal','quinzenal','mensal','anual'];
  const hora=v=>typeof v==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
  const chaves=['registro','nome','loja','categoria','titulo','tipo','inicio','fim','hora_inicio','hora_fim','frequencia','repetir_ate'];
  if(!d||d.inicio!==f.p_inicio||d.fim!==f.p_fim||!portalDataAgendaValida(d.hoje)||!Array.isArray(d.lojas)||
     !d.lojas.length||d.lojas.some(l=>!l||typeof l.id!=='string'||typeof l.rotulo!=='string'||!contexto.lojas.some(x=>x.id===l.id))||
     new Set(d.lojas.map(l=>l.id)).size!==d.lojas.length||!Array.isArray(d.itens)||d.itens.length>2000||
     d.itens.some(i=>!i||Object.keys(i).some(k=>!chaves.includes(k))||typeof i.registro!=='string'||typeof i.nome!=='string'||typeof i.titulo!=='string'||
       !d.lojas.some(l=>l.id===i.loja)||(f.p_loja&&i.loja!==f.p_loja)||(f.p_categoria!=='todos'&&i.categoria!==f.p_categoria)||
       !portalDataAgendaValida(i.inicio)||!portalDataAgendaValida(i.fim)||i.fim<i.inicio||i.inicio>f.p_fim||i.fim<f.p_inicio||
       !freq.includes(i.frequencia)||(i.repetir_ate!==null&&!portalDataAgendaValida(i.repetir_ate))||
       (i.categoria==='evento'?!permitidos.includes(i.tipo):!['ferias','folga'].includes(i.categoria)||i.tipo!==i.categoria||i.frequencia!=='unica')||
       ((i.hora_inicio===null)!==(i.hora_fim===null))||(i.hora_inicio!==null&&(!hora(i.hora_inicio)||!hora(i.hora_fim)))))
    throw Error('Resposta da agenda inválida ou fora do escopo autorizado.');
  return d;
}
function portalCriarAgendaReal({post,sessao,contexto,podeAcessar,ocupado,definirOcupado}){
  const $=id=>document.getElementById(id), painel=$('painelAgendaReal'), form=$('agendaRealForm'), lista=$('agendaRealLista');
  let dados=null,pagina=0,geracao=0,emCurso=false,assinatura='';
  const escopo=()=>JSON.stringify([contexto()?.perfil,contexto()?.acoes,contexto()?.lojas]);
  const vigente=(t,g)=>sessao()===t&&geracao===g&&!painel.hidden&&podeAcessar()&&assinatura===escopo();
  const data=v=>v.split('-').reverse().join('/');
  const frequencias={unica:'',diaria:'Diária',semanal:'Semanal',quinzenal:'A cada 15 dias',mensal:'Mensal',anual:'Anual'};
  function limpar(){
    geracao++;dados=null;pagina=0;assinatura='';
    lista.replaceChildren();$('agendaRealMsg').textContent='';$('agendaRealResumo').textContent='';$('agendaRealPagina').textContent='';
    form.reset();$('agendaRealLoja').replaceChildren(new Option('Todas as lojas habilitadas',''));
  }
  function sync(){
    if(painel.hidden)return;
    if(!podeAcessar()||(assinatura&&assinatura!==escopo())){
      limpar();$('agendaRealMsg').textContent='A autorização mudou. Consulte novamente ou volte ao início.';
    }
    const bloqueado=!podeAcessar()||ocupado()||emCurso;
    for(const el of form.querySelectorAll('input,select,button'))el.disabled=bloqueado;
    $('agendaRealAnterior').disabled=bloqueado||pagina===0;
    $('agendaRealProxima').disabled=bloqueado||!dados||(pagina+1)*20>=dados.itens.length;
  }
  function render(){
    lista.replaceChildren();
    if(!dados)return;
    const itens=dados.itens;
    $('agendaRealResumo').textContent=itens.length+' ocorrência(s) no período · '+data(dados.inicio)+' a '+data(dados.fim);
    $('agendaRealPagina').textContent='Página '+(pagina+1)+' de '+Math.max(1,Math.ceil(itens.length/20));
    if(!itens.length){lista.textContent='Nenhum evento, férias ou folga no período selecionado.';sync();return;}
    const table=document.createElement('table'), head=table.createTHead().insertRow(), body=table.createTBody();
    for(const titulo of ['Data','Horário','Evento / descanso','Colaborador','Loja','Frequência']){
      const th=document.createElement('th');th.textContent=titulo;head.append(th);
    }
    for(const i of itens.slice(pagina*20,(pagina+1)*20)){
      const tr=body.insertRow();
      const valores=[data(i.inicio)+(i.fim!==i.inicio?' a '+data(i.fim):''),i.hora_inicio?i.hora_inicio+' às '+i.hora_fim:'—',i.titulo,i.nome,dados.lojas.find(l=>l.id===i.loja).rotulo,frequencias[i.frequencia]+(i.repetir_ate?' até '+data(i.repetir_ate):'')||'—'];
      for(const v of valores)tr.insertCell().textContent=v;
    }
    lista.append(table);sync();
  }
  async function consultar(){
    if(!podeAcessar()||painel.hidden||ocupado()||emCurso)return;
    let f;
    try{f=portalValidarFiltroAgenda({inicio:$('agendaRealInicio').value,fim:$('agendaRealFim').value,loja:$('agendaRealLoja').value,categoria:$('agendaRealCategoria').value},contexto());}
    catch(err){dados=null;lista.replaceChildren();$('agendaRealResumo').textContent='';$('agendaRealPagina').textContent='';$('agendaRealMsg').textContent=err.message;sync();return;}
    dados=null;pagina=0;lista.replaceChildren();$('agendaRealResumo').textContent='';$('agendaRealPagina').textContent='';
    assinatura=escopo();const t=sessao(),g=++geracao;
    emCurso=true;definirOcupado(true);$('agendaRealMsg').textContent='Consultando agenda...';
    try{
      const {data:res}=await post('/rest/v1/rpc/bigmais_exp_agenda_operacional_listar_v1',f,true);
      if(!vigente(t,g))return;
      dados=portalValidarAgendaReal(res,f,contexto());
      const select=$('agendaRealLoja');select.replaceChildren(new Option('Todas as lojas habilitadas',''));
      for(const l of dados.lojas)select.add(new Option(l.rotulo,l.id));
      select.value=f.p_loja||'';
      $('agendaRealMsg').textContent='';render();
    }catch(err){if(vigente(t,g))$('agendaRealMsg').textContent=err.message||'Consulta indisponível.';}
    finally{emCurso=false;definirOcupado(false);sync();}
  }
  function abrir(){
    limpar();
    const p=portalPeriodoAgendaReal();$('agendaRealInicio').value=p.inicio;$('agendaRealFim').value=p.fim;
    consultar();
  }
  form.onsubmit=e=>{e.preventDefault();consultar();};
  $('agendaRealAnterior').onclick=()=>{if(pagina>0){pagina--;render();}};
  $('agendaRealProxima').onclick=()=>{if(dados&&(pagina+1)*20<dados.itens.length){pagina++;render();}};
  return {abrir,limpar,sync};
}
