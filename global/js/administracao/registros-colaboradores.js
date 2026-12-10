'use strict';

const portalTiposRegistroReal=[
 ['reuniao','Reunião','evento'],['alinhamento','Alinhamento','evento'],['compromisso','Compromisso','evento'],['demanda','Demanda','evento'],
 ['treinamento','Treinamento','evento'],['reconhecimento','Reconhecimento','evento'],['feedback','Feedback','privado'],['acompanhamento','Acompanhamento','privado'],
 ['falta_justificada','Falta justificada','geral'],['falta_injustificada','Falta injustificada','geral'],['atraso','Atraso','geral'],
 ['advertencia_verbal','Advertência verbal','disciplinar'],['advertencia_escrita','Advertência escrita','disciplinar'],['suspensao','Suspensão','disciplinar'],
 ['atestado','Atestado','atestado'],['ferias','Férias','descanso'],['folga','Folga','descanso'],['outro','Outro registro','geral']
];
const portalCategoriasRegistroReal=[
 ['evento','Eventos e compromissos'],['privado','Feedback e acompanhamento'],
 ['geral','Ocorrências funcionais'],['disciplinar','Medidas disciplinares'],
 ['atestado','Atestados'],['descanso','Férias e folgas']
];
function portalTiposRegistroAutorizados(acoes) {
 return portalTiposRegistroReal.filter(([t,,g])=>acoes.includes(portalAcaoRegistroReal(t,false,true))||(g==='evento'&&acoes.includes('gerenciar_eventos')));
}
const portalFrequenciasRegistroReal=[['unica','Não se repete'],['diaria','Diariamente'],['semanal','Semanalmente'],['quinzenal','A cada 15 dias'],['mensal','Mensalmente'],['anual','Anualmente']];
function portalAcaoRegistroReal(tipo,compartilhar,escrita){
 const grupo=portalTiposRegistroReal.find(x=>x[0]===tipo)?.[2];
 if(!grupo)return null;
 if(grupo==='disciplinar')return escrita?'registrar_advertencias':'consultar_advertencias';
 if(grupo==='atestado')return escrita?'registrar_atestados':'consultar_atestados';
 if(grupo==='descanso')return escrita?'gerenciar_ferias_folgas':'consultar_ferias_folgas';
 if(compartilhar&&grupo==='evento')return escrita?'gerenciar_eventos':'consultar_agenda';
 return escrita?'gerenciar_registros_funcionais':'consultar_registros_funcionais';
}
function portalPrepararRegistroReal(campos,dados){
 const grupo=portalTiposRegistroReal.find(x=>x[0]===campos.tipo)?.[2], evento=['evento','privado'].includes(grupo);
 const compartilhar=grupo==='evento'&&campos.compartilhar_agenda===true;
 const data=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 const hora=v=>/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
 const inicio=campos.data_inicio,fim=campos.data_fim||null,obs=String(campos.observacao||'').trim();
 const titulo=evento?String(campos.titulo||'').trim():null,hi=evento?campos.hora_inicio||null:null,hf=evento?campos.hora_fim||null:null;
 const freq=compartilhar?campos.frequencia||'unica':'unica',ate=compartilhar&&freq!=='unica'?campos.repetir_ate||null:null;
 if(!grupo||!dados.vigente||!dados.acoes.includes(portalAcaoRegistroReal(campos.tipo,compartilhar,true)))throw Error('Categoria não autorizada.');
 if(!data(inicio)||inicio<dados.inicio_vinculo||(fim&&(!data(fim)||fim<inicio))||obs.length>500)throw Error('Confira datas e observação.');
 if(evento&&(!titulo||titulo.length>120||!!hi!==!!hf||(hi&&(!hora(hi)||!hora(hf)||((fim||inicio)===inicio&&hf<=hi)))))throw Error('Confira título e horários.');
 if(!portalFrequenciasRegistroReal.some(x=>x[0]===freq)||(ate&&(!data(ate)||ate<inicio)))throw Error('Confira a frequência e o encerramento.');
 if(compartilhar&&obs&&!dados.acoes.includes('gerenciar_registros_funcionais'))throw Error('Observação privada exige permissão de registros funcionais.');
 return {tipo:campos.tipo,data_inicio:inicio,data_fim:fim,observacao:obs,titulo,hora_inicio:hi,hora_fim:hf,compartilhar_agenda:compartilhar,frequencia:freq,repetir_ate:ate};
}
function portalValidarRegistrosReais(d,p){
 const data=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
 const permitidas=new Set(portalTiposRegistroReal.flatMap(([t])=>[portalAcaoRegistroReal(t,false,false),portalAcaoRegistroReal(t,false,true),portalAcaoRegistroReal(t,true,false),portalAcaoRegistroReal(t,true,true)]));
 if(!d||d.pessoa!==p.id||d.loja!==p.loja||!data(d.hoje)||!data(d.inicio_vinculo)||typeof d.vigente!=='boolean'||
 !Array.isArray(d.acoes)||d.acoes.some(a=>!permitidas.has(a))||!Array.isArray(d.registros)||d.registros.length>200||
 d.registros.some(r=>!r||typeof r.id!=='string'||!data(r.data_inicio)||(r.data_fim!==null&&!data(r.data_fim))||
 typeof r.compartilhar_agenda!=='boolean'||!d.acoes.includes(portalAcaoRegistroReal(r.tipo,r.compartilhar_agenda,false))||
 (r.compartilhar_agenda&&!['evento'].includes(portalTiposRegistroReal.find(x=>x[0]===r.tipo)?.[2]))||
 !portalFrequenciasRegistroReal.some(x=>x[0]===r.frequencia)||!Number.isFinite(Date.parse(r.criado_em))||
 (r.observacao!==null&&typeof r.observacao!=='string')||
 (r.compartilhar_agenda&&!d.acoes.includes('consultar_registros_funcionais')&&r.observacao!==null)))
 throw Error('Resposta de registros inválida ou não autorizada.');
 return d;
}
function portalCriarRegistrosReais({post,sessao,contexto,podeAcessar,ocupado,definirOcupado}){
 const $=id=>document.getElementById(id),dlg=$('colRegistroDialog'),form=$('colRegistroForm');
 let pessoa=null,dados=null,geracao=0,emCurso=false,assinatura='';
 const escopo=()=>JSON.stringify([contexto()?.perfil,contexto()?.acoes,contexto()?.lojas]);
 const podeConsultar=()=>podeAcessar()&&['consultar_registros_funcionais','consultar_advertencias','consultar_atestados','consultar_ferias_folgas','consultar_agenda'].some(a=>contexto()?.acoes?.includes(a));
 const vigente=(t,g)=>sessao()===t&&g===geracao&&podeConsultar()&&assinatura===escopo()&&dlg.open;
 const data=v=>v?v.split('-').reverse().join('/'):'—';
 const categoria=$('colRegistroCategoria'),tipo=$('colRegistroTipo'),comp=$('colRegistroCompartilhar'),freq=$('colRegistroFreq');
 function limpar(){
  geracao++;pessoa=null;dados=null;assinatura='';
  if(dlg.open)dlg.close();
  $('colRegistroNome').textContent='';$('colRegistroMsg').textContent='';
  $('colRegistroHistorico').replaceChildren();form.reset();categoria.replaceChildren();tipo.replaceChildren();form.hidden=true;
 }
 function sync(){
  if(!dlg.open)return;
  if(!podeConsultar()||assinatura!==escopo()){limpar();return;}
  const bloqueado=ocupado()||emCurso||!dados?.vigente;
  for(const el of form.querySelectorAll('input,select,textarea,button'))el.disabled=bloqueado;
  $('colRegistroFechar').disabled=emCurso;
  if(!bloqueado){tipo.disabled=!categoria.value;atualizarCampos(false);}
 }
 function atualizarCampos(redefinir){
  if(!dados)return;
  const grupo=portalTiposRegistroReal.find(x=>x[0]===tipo.value)?.[2];
  const evento=['evento','privado'].includes(grupo);
  const podeAgenda=grupo==='evento'&&dados.acoes.includes('gerenciar_eventos');
  const podePrivado=dados.acoes.includes('gerenciar_registros_funcionais');
  if(redefinir)comp.checked=podeAgenda;
  if(!podeAgenda)comp.checked=false;
  if(podeAgenda&&!podePrivado)comp.checked=true;
  $('colRegistroEvento').hidden=!evento;
  $('colRegistroCompartilharWrap').hidden=!podeAgenda;
  comp.disabled=!podeAgenda||!podePrivado;
  $('colRegistroRecorrencia').hidden=!comp.checked;
  $('colRegistroAteWrap').hidden=!comp.checked||freq.value==='unica';
  $('colRegistroObsWrap').hidden=comp.checked&&!podePrivado;
  $('colRegistroObs').disabled=comp.checked&&!podePrivado;
  $('colRegistroTituloEvento').required=evento;
  $('colRegistroAte').min=$('colRegistroData').value;
 }
 function montarTipos(){
  tipo.replaceChildren(new Option('Selecione o tipo',''));
  if(dados)for(const [t,n,g] of portalTiposRegistroAutorizados(dados.acoes))if(g===categoria.value)tipo.add(new Option(n,t));
  if(tipo.options.length===2)tipo.selectedIndex=1;
  tipo.disabled=!categoria.value;
  atualizarCampos(true);
 }
 function montar(d){
  dados=portalValidarRegistrosReais(d,pessoa);
  const hist=$('colRegistroHistorico');hist.replaceChildren();
  for(const r of dados.registros){
   const box=document.createElement('div');box.className='painel secao-original-dev';
   const titulo=document.createElement('strong');titulo.textContent=portalTiposRegistroReal.find(x=>x[0]===r.tipo)[1]+(r.titulo?' · '+r.titulo:'');box.append(titulo);
   const linha=document.createElement('p');linha.className='nota';linha.textContent=data(r.data_inicio)+(r.data_fim?' a '+data(r.data_fim):'')+(r.hora_inicio?' · '+r.hora_inicio+' às '+r.hora_fim:'')+(!r.ciclo_atual?' · Vínculo anterior':'');box.append(linha);
   if(r.compartilhar_agenda){const p=document.createElement('p');p.className='nota';p.textContent='Compartilhado · '+portalFrequenciasRegistroReal.find(x=>x[0]===r.frequencia)[1]+(r.repetir_ate?' até '+data(r.repetir_ate):'');box.append(p);}
   if(r.agenda_alteracoes>0){const p=document.createElement('p');p.className='nota';p.textContent='Registro original preservado · '+r.agenda_alteracoes+' alteração(ões) na agenda'+(r.agenda_cancelada_desde?' · série cancelada desde '+data(r.agenda_cancelada_desde):'');box.append(p);}
   if(r.observacao){const p=document.createElement('p');p.textContent=r.observacao;box.append(p);}
   const criado=document.createElement('p');criado.className='nota';criado.textContent='Registrado em '+new Date(r.criado_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});box.append(criado);hist.append(box);
  }
  if(!dados.registros.length)hist.textContent='Nenhum registro disponível para suas permissões.';
  if(dados.registros.length===200){const p=document.createElement('p');p.textContent='Exibindo até 200 registros recentes.';hist.append(p);}
  const permitidos=portalTiposRegistroAutorizados(dados.acoes);
  categoria.replaceChildren(new Option('Selecione a categoria',''));
  for(const [g,n] of portalCategoriasRegistroReal)if(permitidos.some(t=>t[2]===g))categoria.add(new Option(n,g));
  if(categoria.options.length===2)categoria.selectedIndex=1;
  montarTipos();
  form.hidden=!dados.vigente||!permitidos.length;
  $('colRegistroData').min=dados.inicio_vinculo;$('colRegistroData').value=dados.hoje;
  freq.replaceChildren(...portalFrequenciasRegistroReal.map(([k,n])=>new Option(n,k)));
  atualizarCampos(true);
 }
 async function abrir(p,categoriaInicial=''){
  if(!podeConsultar()||ocupado()||emCurso)return;
  limpar();pessoa=p;assinatura=escopo();$('colRegistroNome').textContent=p.nome;dlg.showModal();
  const t=sessao(),g=geracao;emCurso=true;definirOcupado(true);$('colRegistroMsg').textContent='Consultando registros...';
  try{const {data}=await post('/rest/v1/rpc/bigmais_exp_colaboradores_registros_listar_v1',{p_pessoa:p.id},true);if(vigente(t,g)){montar(data);if(categoriaInicial&&Array.from(categoria.options).some(o=>o.value===categoriaInicial)){categoria.value=categoriaInicial;montarTipos();} $('colRegistroMsg').textContent='';}}
  catch(err){if(vigente(t,g))$('colRegistroMsg').textContent=err.message||'Consulta indisponível.';}
  finally{emCurso=false;definirOcupado(false);sync();}
 }
 categoria.onchange=montarTipos;tipo.onchange=()=>atualizarCampos(true);comp.onchange=()=>atualizarCampos(false);freq.onchange=()=>atualizarCampos(false);$('colRegistroData').onchange=()=>atualizarCampos(false);
 $('colRegistroFechar').onclick=()=>{if(!emCurso)limpar();};
 dlg.addEventListener('cancel',e=>{e.preventDefault();if(!emCurso)limpar();});
 form.onsubmit=async e=>{
  e.preventDefault();if(!pessoa||!dados?.vigente||!podeConsultar()||ocupado()||emCurso)return;
  let payload;
  try{payload=portalPrepararRegistroReal({tipo:tipo.value,data_inicio:$('colRegistroData').value,data_fim:$('colRegistroFim').value,observacao:$('colRegistroObs').disabled?'':$('colRegistroObs').value,titulo:$('colRegistroTituloEvento').value,hora_inicio:$('colRegistroHoraInicio').value,hora_fim:$('colRegistroHoraFim').value,compartilhar_agenda:comp.checked,frequencia:freq.value,repetir_ate:$('colRegistroAte').value},dados);}
  catch(err){$('colRegistroMsg').textContent=err.message;return;}
  const p=pessoa,t=sessao(),g=geracao;let atualizar=false;emCurso=true;definirOcupado(true);$('colRegistroMsg').textContent='Salvando registro...';
  try{const {data}=await post('/rest/v1/rpc/bigmais_exp_colaboradores_registro_criar_v1',{p_pessoa:p.id,p_dados:payload},true);if(!vigente(t,g))return;if(data?.pessoa!==p.id||typeof data.id!=='string')throw Error('Gravação não confirmada.');atualizar=true;}
  catch(err){if(vigente(t,g)){dados=null;form.hidden=true;$('colRegistroMsg').textContent=(err.message||'Gravação não confirmada.')+' Feche e reabra antes de tentar novamente.';}}
  finally{emCurso=false;definirOcupado(false);sync();}
  if(atualizar&&vigente(t,g))await abrir(p);
 };
 return {abrir,limpar,sync,podeConsultar};
}
