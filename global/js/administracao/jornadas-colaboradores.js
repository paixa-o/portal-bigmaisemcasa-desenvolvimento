'use strict';

const portalDiasJornada=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
function portalMinutosJornada(d){
  const hora=v=>typeof v==='string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
  const m=v=>Number(v.slice(0,2))*60+Number(v.slice(3,5));
  if(!hora(d.entrada)||!hora(d.saida)||d.entrada>=d.saida ||
     !!d.almoco!==!!d.retorno || (d.almoco && (!hora(d.almoco)||!hora(d.retorno)||
       !(d.entrada<=d.almoco && d.almoco<d.retorno && d.retorno<=d.saida))))
    throw Error('Confira a sequência dos horários diurnos.');
  const n=m(d.saida)-m(d.entrada)-(d.almoco?m(d.retorno)-m(d.almoco):0);
  if(n<=0)throw Error('A carga líquida precisa ser positiva.');
  return n;
}
function portalValidarJornadaReal(d,p){
  const data=v=>typeof v==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  if(!d||d.pessoa!==p.id||d.loja!==p.loja||!data(d.hoje)||!data(d.inicio_minimo)||
    typeof d.pode_editar!=='boolean'||!/^[a-f0-9]{32}$/.test(d.revisao||'')||
    !Array.isArray(d.versoes)||d.versoes.length>50)throw Error('Resposta de jornada inválida.');
  for(const v of d.versoes){
    if(!data(v.inicio)||(v.fim!==null&&(!data(v.fim)||v.fim<v.inicio))||
      typeof v.ciclo_atual!=='boolean'||!Number.isFinite(Date.parse(v.criado_em))||
      !Array.isArray(v.dias)||!v.dias.length||v.dias.length>7||
      new Set(v.dias.map(x=>x.dia)).size!==v.dias.length||
      v.dias.some(x=>!Number.isInteger(x.dia)||x.dia<1||x.dia>7)||
      v.dias.reduce((s,x)=>s+portalMinutosJornada(x),0)!==v.minutos)
      throw Error('Histórico de jornada inválido.');
  }
  return d;
}
function portalCriarJornadasReais({post,sessao,contexto,podeAcessar,ocupado,definirOcupado}){
  const $=id=>document.getElementById(id), dlg=$('colJornadaDialog'), form=$('colJornadaForm');
  let pessoa=null,dados=null,geracao=0,emCurso=false,assinatura='';
  const escopo=()=>JSON.stringify([contexto()?.perfil,contexto()?.acoes,contexto()?.lojas]);
  const podeConsultar=()=>podeAcessar()&&contexto()?.acoes?.includes('consultar_jornadas');
  const vigente=(t,g)=>sessao()===t&&g===geracao&&podeConsultar()&&assinatura===escopo()&&dlg.open;
  const duracao=n=>Math.floor(n/60)+'h'+String(n%60).padStart(2,'0');
  const data=v=>v?v.split('-').reverse().join('/'):'—';
  const diaSeguinte=v=>{const d=new Date(v+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);};
  function limpar(){
    geracao++;pessoa=null;dados=null;assinatura='';
    if(dlg.open)dlg.close();
    $('colJornadaNome').textContent='';$('colJornadaMsg').textContent='';
    $('colJornadaHistorico').replaceChildren();$('colJornadaDias').replaceChildren();
    $('colJornadaTotal').textContent='';form.reset();form.hidden=true;
  }
  function sync(){
    if(!dlg.open)return;
    if(!podeConsultar()||assinatura!==escopo()){limpar();return;}
    for(const el of form.querySelectorAll('input,button'))el.disabled=ocupado()||emCurso||!dados?.pode_editar;
    $('colJornadaFechar').disabled=emCurso;
  }
  function ler(){
    return [...$('colJornadaDias').querySelectorAll('tr')].filter(tr=>tr.querySelector('input[type=checkbox]').checked).map(tr=>{
      const [entrada,almoco,retorno,saida]=[...tr.querySelectorAll('input[type=time]')].map(i=>i.value);
      return {dia:Number(tr.dataset.dia),entrada,almoco,retorno,saida};
    });
  }
  function calcular(){
    let total=0,invalido=false;
    for(const tr of $('colJornadaDias').querySelectorAll('tr')){
      const [check,...horas]=tr.querySelectorAll('input');
      const [entrada,almoco,retorno,saida]=horas.map(i=>i.value);
      for(const i of horas)i.disabled=!check.checked||ocupado()||emCurso||!dados?.pode_editar;
      let valor='—';
      if(check.checked)try{const n=portalMinutosJornada({entrada,almoco,retorno,saida});total+=n;valor=duracao(n);}catch{invalido=true;valor='Confira';}
      tr.lastElementChild.textContent=valor;
    }
    $('colJornadaTotal').textContent=invalido?'Confira os dias marcados.':'Carga semanal líquida: '+duracao(total);
  }
  function montar(d){
    dados=portalValidarJornadaReal(d,pessoa);
    const historico=$('colJornadaHistorico');
    historico.replaceChildren();
    for(const v of dados.versoes){
      const box=document.createElement('details'),titulo=document.createElement('summary');
      const situacao=!v.ciclo_atual?'Vínculo anterior':pessoa.fim&&pessoa.fim<=dados.hoje?'Vínculo encerrado':v.inicio>dados.hoje?'Programada':v.fim&&v.fim<dados.hoje?'Anterior':'Vigente';
      titulo.textContent=situacao+' · '+data(v.inicio)+' a '+(v.fim?data(v.fim):'sem fim definido')+' · '+duracao(v.minutos)+'/semana';
      box.append(titulo);
      for(const x of v.dias){const p=document.createElement('p');p.textContent=portalDiasJornada[x.dia-1]+': '+x.entrada+' – '+x.saida+(x.almoco?' · intervalo '+x.almoco+' – '+x.retorno:'')+' · '+duracao(portalMinutosJornada(x));box.append(p);}
      const criado=document.createElement('p');criado.className='nota';criado.textContent='Registrada em '+new Date(v.criado_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});box.append(criado);
      historico.append(box);
    }
    if(!dados.versoes.length)historico.textContent='Nenhuma jornada cadastrada.';
    form.hidden=!dados.pode_editar;
    if(!dados.pode_editar)return;
    const ultima=dados.versoes.filter(v=>v.ciclo_atual).sort((a,b)=>b.inicio.localeCompare(a.inicio))[0];
    const min=ultima&&ultima.inicio>=dados.inicio_minimo?diaSeguinte(ultima.inicio):dados.inicio_minimo;
    $('colJornadaInicio').min=min;$('colJornadaInicio').value=min;
    const tbody=$('colJornadaDias');tbody.replaceChildren();
    for(let i=1;i<=7;i++){
      const tr=tbody.insertRow();tr.dataset.dia=i;
      const anterior=ultima?.dias.find(x=>x.dia===i);
      const check=document.createElement('input');check.type='checkbox';check.checked=!!anterior;check.setAttribute('aria-label','Trabalha '+portalDiasJornada[i-1]);
      tr.insertCell().append(check);tr.insertCell().textContent=portalDiasJornada[i-1];
      for(const [k,rotulo] of [['entrada','Entrada'],['almoco','Almoço'],['retorno','Retorno'],['saida','Saída']]){
        const el=document.createElement('input');el.type='time';el.value=anterior?.[k]||'';el.setAttribute('aria-label',portalDiasJornada[i-1]+' '+rotulo);tr.insertCell().append(el);
      }
      tr.insertCell().textContent='—';
    }
    calcular();
  }
  async function abrir(p){
    if(!podeConsultar()||ocupado()||emCurso)return;
    limpar();pessoa=p;assinatura=escopo();
    $('colJornadaNome').textContent=p.nome;dlg.showModal();
    const t=sessao(),g=geracao;
    emCurso=true;definirOcupado(true);$('colJornadaMsg').textContent='Consultando jornadas...';
    try{
      const {data}=await post('/rest/v1/rpc/bigmais_exp_colaboradores_jornada_listar_v1',{p_pessoa:p.id},true);
      if(vigente(t,g)){montar(data);$('colJornadaMsg').textContent='';}
    }catch(err){if(vigente(t,g))$('colJornadaMsg').textContent=err.message||'Consulta indisponível.';}
    finally{emCurso=false;definirOcupado(false);sync();if(dlg.open&&dados)calcular();}
  }
  $('colJornadaDias').addEventListener('input',calcular);
  $('colJornadaFechar').onclick=()=>{if(!emCurso)limpar();};
  dlg.addEventListener('cancel',e=>{e.preventDefault();if(!emCurso)limpar();});
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!pessoa||!dados?.pode_editar||!podeConsultar()||ocupado()||emCurso)return;
    let dias;
    try{dias=ler();if(!dias.length)throw Error('Marque ao menos um dia.');dias.forEach(portalMinutosJornada);}
    catch(err){$('colJornadaMsg').textContent=err.message;return;}
    const inicio=$('colJornadaInicio').value;
    if(!inicio||inicio<$('colJornadaInicio').min){$('colJornadaMsg').textContent='Confira a data de vigência.';return;}
    if(!confirm('Salvar nova jornada a partir de '+data(inicio)+'? Os horários anteriores serão preservados.'))return;
    const p=pessoa,t=sessao(),g=geracao;
    let atualizar=false;
    emCurso=true;definirOcupado(true);$('colJornadaMsg').textContent='Salvando jornada...';
    try{
      const {data}=await post('/rest/v1/rpc/bigmais_exp_colaboradores_jornada_salvar_v1',{p_pessoa:p.id,p_revisao:dados.revisao,p_inicio:inicio,p_dias:dias},true);
      if(!vigente(t,g))return;
      if(data?.pessoa!==p.id||data.inicio!==inicio)throw Error('Gravação não confirmada.');
      atualizar=true;
    }catch(err){if(vigente(t,g)){dados=null;form.hidden=true;$('colJornadaMsg').textContent=(err.message||'Gravação não confirmada.')+' Feche e reabra a jornada antes de tentar novamente.';}}
    finally{emCurso=false;definirOcupado(false);sync();}
    if(atualizar&&vigente(t,g))await abrir(p);
  };
  return {abrir,limpar,sync,podeConsultar};
}
