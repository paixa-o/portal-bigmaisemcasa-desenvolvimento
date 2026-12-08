// Coletor DEV. Cada baixa é confirmada pelo servidor para um único pedido.
export function gruposColetor(itens){
 const m=new Map();for(const i of itens){const k=JSON.stringify([i.sku,i.unidade_designada]);if(!m.has(k))m.set(k,[]);m.get(k).push(i);}
 const cmp=(a,b)=>String(a??'').localeCompare(String(b??''),'pt-BR',{numeric:true});
 return [...m.values()].map(g=>g.sort((a,b)=>cmp(a.pedido_id,b.pedido_id)||cmp(a.item_id,b.item_id))).sort((a,b)=>cmp(a[0].descricao,b[0].descricao)||cmp(a[0].sku,b[0].sku));
}
export function situacaoQuantidade(valor,max,un){
 const v=String(valor).trim().replace(',','.');
 if(!/^\d{1,11}(\.\d{1,3})?$/.test(v)||Number(v)>Number(max)||(un==='UN'&&!Number.isInteger(Number(v))))return null;
 return {valor:v,tipo:Number(v)===0?'FALTA':Number(v)<Number(max)?'PARCIAL':'INTEGRAL'};
}
export function abrirColetor({host,atual,request}){
 const el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e;};
 const bot=(t,fn,cls='sec')=>{const b=el('button',t,cls);b.type='button';b.addEventListener('click',fn);return b;};
 const label=(t,c)=>{const l=el('label',t);l.append(c);return l;};
 const opt=(v,t)=>{const o=el('option',t);o.value=v;return o;};
 const fmt=(n,u)=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:3})+' '+u;
 const total=g=>fmt(g.reduce((s,i)=>s+Math.round(Number(i.quantidade_designada)*1000),0)/1000,g[0].unidade_designada);
 const aberto=i=>['DESIGNADO','EM_SEPARACAO'].includes(i.situacao_separacao),feito=i=>['SEPARADO','DIVERGENCIA'].includes(i.situacao_separacao);
 const status=i=>i.situacao_separacao==='SEPARADO'?'Concluído':i.situacao_separacao==='DIVERGENCIA'?(Number(i.quantidade_separada)===0?'Falta / Corte':'Parcial'):i.situacao_separacao==='REVISAR'?'Revisar origem':'Pendente';
 const root=el('div',null,'coletor-dev'),inicio=el('section',null,'painel coletor-escolha'),trabalho=el('section',null,'coletor-trabalho'),info=el('p',null,'coletor-msg'),lista=el('div',null,'coletor-lista'),sel=el('select'),resumo=el('div',null,'coletor-resumo'),perfil=el('p'),busca=el('input'),progresso=el('span'),abas=el('div',null,'coletor-abas'),rodape=el('div',null,'coletor-rodape');
 let itens=[],designacao='',filtro='pendentes',ocupado=false,encerrado=false,ctrl=null,modal=null,modalFechar=null,listaValida=false;
 const vivo=()=>!encerrado&&atual(),daDesignacao=()=>itens.filter(i=>i.designacao_id===designacao);
 info.setAttribute('role','status');info.setAttribute('aria-live','polite');
 const atualizar=bot('Atualizar',()=>carregar()),iniciar=bot('Iniciar separação',()=>{if(!listaValida||!sel.value||ocupado)return;designacao=sel.value;filtro='pendentes';inicio.hidden=true;trabalho.hidden=false;render();foco();},'primario');
 inicio.append(el('h2','Separações designadas'),perfil,label('Separação designada',sel),atualizar,resumo,iniciar);
 sel.addEventListener('change',renderEscolha);
 busca.type='text';busca.inputMode='none';busca.autocomplete='off';busca.placeholder='Bipe ou digite SKU / EAN';busca.maxLength=64;
 const teclado=el('input');teclado.type='checkbox';teclado.addEventListener('change',()=>{busca.inputMode=teclado.checked?'text':'none';foco();});
 const barra=el('div',null,'painel coletor-bipe');barra.append(label('Identificar produto',busca),bot('Localizar',()=>bipar(),'primario'),label('Teclado virtual',teclado),progresso);
 const voltar=bot('Trocar designação',()=>{if(ocupado)return;designacao='';trabalho.hidden=true;inicio.hidden=false;busca.value='';renderEscolha();});
 const recarregar=bot('Atualizar tarefas',()=>carregar());
 const botoesAbas=[];for(const [k,t] of [['pendentes','Pendentes'],['todos','Todos'],['concluidos','Concluídos']]){const b=bot(t,()=>{filtro=k;render();foco();});b.dataset.filtro=k;botoesAbas.push(b);abas.append(b);}
 const finalizar=bot('Finalizar separação',()=>{if(ocupado||!listaValida||daDesignacao().some(i=>!feito(i))||!daDesignacao().length)return;if(window.confirm('Confirmar a finalização desta designação? Todos os registros já foram enviados.'))gravar('coletor_finalizar',{designacao_id:designacao},'Separação finalizada.');},'verde');
 const falta=el('p');rodape.append(falta,finalizar);
 const nav=el('div',null,'coletor-acoes');nav.append(voltar,recarregar);
 trabalho.append(nav,barra,abas,lista,rodape);trabalho.hidden=true;root.append(inicio,info,trabalho);host.replaceChildren(root);
 function foco(){if(vivo()&&!ocupado&&!trabalho.hidden&&!modal)busca.focus();}
 function mensagem(t,erro=false){info.textContent=t;info.classList.toggle('erro',erro);}
 function travar(v){ocupado=v;for(const c of root.querySelectorAll('button,input,select,textarea'))c.disabled=v;if(!v){if(modal)modalFechar?.();renderEscolha();render();}}
 function renderEscolha(){
  const previo=sel.value;const m=new Map();for(const i of itens)if(!m.has(i.designacao_id))m.set(i.designacao_id,i);
  sel.replaceChildren(opt('','Selecione a designação'),...[...m.values()].sort((a,b)=>Number(Boolean(a.finalizado_em))-Number(Boolean(b.finalizado_em))).map(i=>opt(i.designacao_id,'#'+i.designacao_id+' · '+i.departamento+' · '+i.rota+(i.finalizado_em?' · Finalizada':''))));
  if(m.has(previo))sel.value=previo;else if(m.has(designacao))sel.value=designacao;
  const g=itens.filter(i=>i.designacao_id===sel.value),i=g[0];perfil.textContent=itens[0]?.separador?'Separador: '+itens[0].separador:'Separador autenticado';
  resumo.replaceChildren();if(i){resumo.append(el('strong',i.loja+' · '+i.departamento),el('p','Rota / retirada: '+i.rota),el('p',new Set(g.map(x=>x.pedido_id)).size+' pedido(s) · '+gruposColetor(g).length+' produto(s) · '+g.filter(feito).length+'/'+g.length+' linhas concluídas'),el('p',i.finalizado_em?'Finalizada':'Designação #'+i.designacao_id));}
  else resumo.append(el('p',itens.length?'Escolha uma designação.':'Nenhuma designação recebida. Solicite ao administrador.'));
  iniciar.textContent=i?.finalizado_em?'Consultar separação':'Iniciar separação';iniciar.disabled=ocupado||!listaValida||!i;
 }
 function render(){
  if(trabalho.hidden)return;lista.replaceChildren();const rows=daDesignacao(),grupos=gruposColetor(rows),restam=rows.filter(i=>!feito(i)).length,finalizada=Boolean(rows[0]?.finalizado_em);
  progresso.textContent='Progresso: '+grupos.filter(g=>g.every(feito)).length+'/'+grupos.length+' produtos · '+(rows.length-restam)+'/'+rows.length+' linhas';
  for(const b of botoesAbas){b.classList.toggle('primario',b.dataset.filtro===filtro);b.setAttribute('aria-pressed',String(b.dataset.filtro===filtro));}
  for(const g of grupos){
   const pend=g.filter(aberto);if(filtro==='pendentes'&&g.every(feito)||filtro==='concluidos'&&!g.every(feito))continue;
   const i=g[0],card=el('article',null,'painel coletor-produto');if(g.every(feito))card.classList.add('coletor-concluido');else if(g.some(feito))card.classList.add('coletor-parcial');
   const top=el('div',null,'coletor-produto-topo');top.append(el('p','SKU '+i.sku+' · '+i.departamento,'nota'),el('strong','Total: '+total(g),'coletor-total'));
   card.append(top,el('p','EAN: '+(i.ean||'—'),'nota'),el('h3',i.descricao));
   for(const x of g){const row=el('div',null,'coletor-pedido');row.append(el('strong','Pedido '+x.pedido_id+' ['+x.rota+']'),el('span',status(x),'coletor-situacao '+(feito(x)?x.situacao_separacao==='DIVERGENCIA'?'divergencia':'ok':'pendente')),el('p','Ped.: '+fmt(x.quantidade_designada,x.unidade_designada)+' · Sep.: '+fmt(x.quantidade_separada??0,x.unidade_designada),'nota'));if(x.observacao)row.append(el('p',x.observacao,'nota'));if(x.sugestao_sku)row.append(el('p','Sugestão: '+x.sugestao_sku+' — '+x.sugestao_descricao,'nota'));card.append(row);}
   if(pend.length&&!finalizada&&listaValida){const a=el('div',null,'coletor-acoes');a.append(bot('Separar / Baixar',()=>abrirModal(g,false),'verde'),bot('Falta / Corte',()=>abrirModal(g,true),'laranja'));card.append(a);}
   lista.append(card);
  }
  if(!lista.children.length)lista.append(el('p','Nenhum produto neste filtro.','nota'));
  falta.textContent=finalizada?'Separação finalizada.':restam?'Restam '+restam+' de '+rows.length+' linhas pendentes ou em revisão.':'Todas as linhas registradas. Confirme a finalização.';
  finalizar.disabled=ocupado||!listaValida||!rows.length||restam>0||finalizada;finalizar.textContent=finalizada?'Separação finalizada':'Finalizar separação';
 }
 function bipar(){
  if(ocupado||modal||!listaValida)return;const codigo=busca.value.trim();busca.value='';if(!codigo){foco();return;}
  const gs=gruposColetor(daDesignacao()).filter(g=>g.some(i=>i.sku===codigo||i.ean===codigo));
  if(gs.length!==1){mensagem(gs.length?'Código ambíguo. Escolha o produto na lista.':'Código não localizado nesta designação. Nenhuma baixa realizada.',true);foco();return;}
  if(!gs[0].some(aberto)||gs[0][0].finalizado_em){mensagem('Produto sem pedidos pendentes. Nenhuma nova baixa realizada.',true);foco();return;}
  abrirModal(gs[0],false);
 }
 busca.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();bipar();}});
 function abrirModal(g,zerar){
  if(ocupado||modal||!listaValida)return;const pend=g.filter(aberto);if(!pend.length)return;
  const d=el('dialog',null,'coletor-modal');modal=d;const pedido=el('select'),q=el('input'),sit=el('p',null,'coletor-resumo'),obs=el('input'),sug=el('input'),sugInfo=el('p','Nenhuma sugestão informada.','nota'),area=el('div',null,'coletor-sugestao'),erro=el('p',null,'coletor-msg erro');erro.setAttribute('role','alert');
  pedido.append(opt('','Selecione o pedido'),...pend.map(i=>opt(i.item_id,'Pedido '+i.pedido_id+' — '+fmt(i.quantidade_designada,i.unidade_designada))));
  q.type='text';q.maxLength=15;q.autocomplete='off';obs.maxLength=300;obs.placeholder='Ex.: ruptura no estoque';sug.maxLength=64;sug.placeholder='Bipe ou digite SKU / EAN';sug.autocomplete='off';
  let escolha=null,confirmada=null,buscando=false;
  function item(){return pend.find(i=>i.item_id===pedido.value);}
  function limparSug(){confirmada=null;sug.value='';sugInfo.textContent='Nenhuma sugestão informada.';}
  function sync(){const i=item(),v=i?situacaoQuantidade(q.value,i.quantidade_designada,i.unidade_designada):null;area.hidden=!v||v.tipo==='INTEGRAL';if(area.hidden){limparSug();obs.value='';}sit.textContent=v?{INTEGRAL:'Concluído (Integral)',PARCIAL:'Concluído (Parcial)',FALTA:'Falta / Corte (Zero separado)'}[v.tipo]:'Informe uma quantidade válida.';ok.disabled=buscando||!i||!v;integral.disabled=!i||buscando;marcarFalta.disabled=!i||buscando;}
  function trocar(){const i=item();q.value=i&&zerar?'0':'';q.inputMode=i?.unidade_designada==='UN'?'numeric':'decimal';obs.value='';limparSug();erro.textContent='';sync();}
  async function pesquisarSug(){const i=item(),codigo=sug.value.trim();if(!i||!codigo||buscando||ocupado)return;confirmada=null;sugInfo.textContent='Consultando…';buscando=true;for(const c of d.querySelectorAll('input,select,button'))c.disabled=true;try{const r=await chamada('coletor_sugerir',{designacao_id:i.designacao_id,item_id:i.item_id,codigo});if(modal!==d||!vivo())return;if(r.modo!=='SUGESTAO'||!r.produto?.sku)throw Error('Sugestão inválida.');confirmada=r.produto;sug.value=r.produto.sku;sugInfo.textContent=r.produto.sku+' — '+r.produto.descricao;erro.textContent='';}catch(e){if(modal===d){confirmada=null;sugInfo.textContent='Não localizada ou incompatível. Confira o código.';}}finally{if(modal===d){buscando=false;for(const c of d.querySelectorAll('input,select,button'))c.disabled=false;sync();}}}
  const buscarSug=bot('Localizar sugestão',pesquisarSug),limpar=bot('Limpar',()=>{limparSug();sync();});
  sug.addEventListener('input',()=>{confirmada=null;sugInfo.textContent='Localize e confirme o código antes de salvar.';});sug.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();pesquisarSug();}});
  area.append(el('strong','Sugestão de produto substituto'),label('Código do substituto (opcional)',sug),buscarSug,limpar,sugInfo,label('Motivo da falta / diferença (obrigatório)',obs));
  const integral=bot('Quantidade integral',()=>{const i=item();if(i){q.value=String(i.quantidade_designada);sync();q.focus();}});
  const marcarFalta=bot('Marcar falta',()=>{if(item()){q.value='0';sync();obs.focus();}},'laranja');
  const ok=bot('Confirmar',()=>{const i=item(),v=i?situacaoQuantidade(q.value,i.quantidade_designada,i.unidade_designada):null;if(!i||!v||buscando||ocupado)return;if(v.tipo!=='INTEGRAL'&&!obs.value.trim()){erro.textContent='Informe o motivo da diferença.';obs.focus();return;}if(v.tipo!=='INTEGRAL'&&sug.value.trim()&&(!confirmada||sug.value.trim()!==confirmada.sku)){erro.textContent='Localize a sugestão ou limpe o campo.';sug.focus();return;}const dados={designacao_id:i.designacao_id,item_id:i.item_id,quantidade:v.valor,motivo:v.tipo==='INTEGRAL'?'':obs.value.trim(),sugestao:v.tipo==='INTEGRAL'?'':confirmada?.sku||''};if(!window.confirm('Pedido '+i.pedido_id+' — '+i.descricao+'\nConfirmar '+fmt(v.valor,i.unidade_designada)+'?'))return;fecharModal(false);gravar('coletor_baixar',dados,'Salvo: pedido '+i.pedido_id+' ('+i.sku+').');},'verde');
  const cancelar=bot('Cancelar',()=>fecharModal(true));const a=el('div',null,'coletor-acoes');a.append(cancelar,marcarFalta,ok);d.append(el('h3',g[0].sku+' — '+g[0].descricao),el('p','Total: '+total(g)+' · EAN: '+(g[0].ean||'—'),'nota'),label('Pedido do cliente',pedido),label('Quantidade separada ('+g[0].unidade_designada+')',q),integral,sit,area,erro,a);root.append(d);
  function fecharModal(f=true){if(modal!==d)return;modal=null;modalFechar=null;d.close();d.remove();if(f)foco();}
  modalFechar=()=>fecharModal(false);d.addEventListener('cancel',e=>{e.preventDefault();if(!buscando)fecharModal(true);});pedido.addEventListener('change',trocar);q.addEventListener('input',sync);
  if(pend.length===1)pedido.value=pend[0].item_id;trocar();d.showModal();(pend.length===1?q:pedido).focus();
 }
 async function chamada(op,dados){const c=new AbortController();ctrl=c;const t=setTimeout(()=>c.abort(),30000);try{return await request(op,dados,c.signal);}finally{clearTimeout(t);if(ctrl===c)ctrl=null;}}
 async function ler(){const r=await chamada('coletor_listar',{});if(!vivo())return false;if(r.modo!=='DEPARTAMENTOS'||!Array.isArray(r.itens))throw Error('Lista inválida.');itens=r.itens;listaValida=true;if(designacao&&!daDesignacao().length){designacao='';trabalho.hidden=true;inicio.hidden=false;}return true;}
 async function carregar(){if(ocupado||modal||!vivo())return;listaValida=false;travar(true);mensagem('Consultando tarefas…');try{if(await ler())mensagem('Tarefas atualizadas.');}catch(e){if(vivo())mensagem('Consulta indisponível. Atualize antes de operar.',true);}finally{if(vivo()){travar(false);foco();}}}
 async function gravar(op,dados,txt){if(ocupado||!vivo()||!listaValida)return;listaValida=false;travar(true);mensagem('Registrando…');try{const r=await chamada(op,dados);if(!vivo())return;if(r.designacao_id!==dados.designacao_id||(op==='coletor_baixar'&&(r.modo!=='EXECUCAO'||r.item_id!==dados.item_id))||(op==='coletor_finalizar'&&(r.modo!=='FINALIZACAO'||!r.finalizado_em)))throw Error('Registro não confirmado.');if(await ler())mensagem(txt);}catch(e){if(vivo())mensagem('Registro ou atualização não confirmado. Atualize as tarefas antes de repetir.',true);}finally{if(vivo()){travar(false);foco();}}}
 carregar();return ()=>{encerrado=true;ctrl?.abort();modalFechar?.();itens=[];root.remove();};
}
