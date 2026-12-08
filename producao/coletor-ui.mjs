// Coletor DEV: somente as designações da sessão autenticada.
export function abrirColetor({host,atual,request}){
 const el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;if(cls)e.className=cls;return e;};
 const bot=(t,fn,cls='sec')=>{const b=el('button',t,cls);b.type='button';b.addEventListener('click',fn);return b;};
 const root=el('div',null,'coletor-dev'),info=el('p'),lista=el('div',null,'coletor-lista'),contagem=el('p'),busca=el('input'),filtro=el('select');
 let itens=[],ocupado=false,encerrado=false,ctrl=null;
 info.setAttribute('role','status');info.setAttribute('aria-live','polite');busca.type='search';busca.placeholder='Digite ou leia SKU / EAN';busca.autocomplete='off';busca.maxLength=120;
 for(const [v,t] of [['abertos','A separar / em separação'],['todos','Todas as minhas designações'],['concluidos','Concluídos']]){const o=el('option',t);o.value=v;filtro.append(o);}
 const buscar=el('label','Produto, SKU, EAN ou pedido');buscar.append(busca);const fil=el('label','Situação');fil.append(filtro);
 const atualizar=bot('Atualizar tarefas',()=>carregar());root.append(el('h2','Minhas separações'),el('p','Homologação — apenas pedidos fictícios. Leitor de código de barras em modo teclado ou digitação manual.','nota'),atualizar,buscar,fil,contagem,info,lista);host.replaceChildren(root);
 const vivo=()=>!encerrado&&atual(),cmp=(a,b)=>String(a??'').localeCompare(String(b??''),'pt-BR',{numeric:true}),qtd=(v,u)=>Number(v).toLocaleString('pt-BR',{maximumFractionDigits:3})+' '+u;
 const concluido=i=>['SEPARADO','DIVERGENCIA'].includes(i.situacao_separacao);
 const abertos=i=>['DESIGNADO','EM_SEPARACAO'].includes(i.situacao_separacao);
 const status=i=>({DESIGNADO:'A separar',EM_SEPARACAO:'Em separação',SEPARADO:'Separado',DIVERGENCIA:'Divergência',REVISAR:'Revisar origem'})[i.situacao_separacao]||i.situacao_separacao;
 function visiveis(){const b=busca.value.trim().toLocaleLowerCase('pt-BR');return itens.filter(i=>(filtro.value==='todos'||(filtro.value==='abertos'&&abertos(i))||(filtro.value==='concluidos'&&concluido(i)))&&(!b||[i.sku,i.ean,i.descricao,i.pedido_id].some(x=>String(x??'').toLocaleLowerCase('pt-BR').includes(b)))).sort((a,b)=>cmp(a.loja,b.loja)||cmp(a.departamento,b.departamento)||cmp(a.descricao,b.descricao)||cmp(a.sku,b.sku)||cmp(a.pedido_id,b.pedido_id));}
 function travar(v){ocupado=v;for(const f of root.querySelectorAll('button,input,select,textarea'))f.disabled=v;}
 function mensagem(t){info.textContent=t;}
 function render(){
  lista.replaceChildren();const rows=visiveis();contagem.textContent=itens.filter(concluido).length+' de '+itens.length+' itens concluídos · '+rows.length+' visíveis';
  if(!rows.length){lista.append(el('p',itens.length?'Nenhum item neste filtro.':'Nenhuma designação recebida. Solicite uma designação ao administrador.','nota'));return;}
  let chave=null,produto=null,grupo=null;
  for(const i of rows){
   const k=JSON.stringify([i.loja_id,i.departamento,i.sku,i.unidade_designada]);
   if(k!==chave){chave=k;grupo=el('section',null,'painel coletor-produto');grupo.append(el('p',i.loja+' · '+i.departamento,'nota'),el('h3',i.descricao),el('p','SKU '+i.sku+' · EAN '+(i.ean||'—')));lista.append(grupo);produto=i;}
   const card=el('div',null,'coletor-item');card.append(el('strong','Pedido '+i.pedido_id+' · '+(i.rota||'—')),el('p',qtd(i.quantidade_designada,i.unidade_designada)+' solicitado · '+status(i)));
   if(i.observacao)card.append(el('p',i.observacao,'nota'));
   if(i.situacao_separacao==='DESIGNADO')card.append(bot('Iniciar separação',()=>gravar(i,'coletor_iniciar'),''));
   else if(i.situacao_separacao==='EM_SEPARACAO'){
    const l=el('label','Quantidade separada ('+i.unidade_designada+')'),q=el('input');q.type='text';q.inputMode=i.unidade_designada==='UN'?'numeric':'decimal';q.placeholder='Informe quantidade';q.maxLength=15;l.append(q);
    const ml=el('label','Motivo se houver diferença'),m=el('input');m.type='text';m.maxLength=300;ml.append(m);
    const full=bot('Quantidade integral',()=>{q.value=String(i.quantidade_designada);q.focus();});
    const concluir=bot('Confirmar separação',()=>{const v=q.value.trim().replace(',','.');if(!/^\d{1,11}(\.\d{1,3})?$/.test(v)||Number(v)>Number(i.quantidade_designada)||(i.unidade_designada==='UN'&&!Number.isInteger(Number(v)))||(Number(v)!==Number(i.quantidade_designada)&&!m.value.trim())){mensagem('Confira a quantidade e informe o motivo da diferença.');q.focus();return;}if(window.confirm('Confirmar '+qtd(v,i.unidade_designada)+' no pedido '+i.pedido_id+'?'))gravar(i,'coletor_concluir',{quantidade:v,motivo:m.value.trim()});},'');
    card.append(l,ml,full,concluir);
   }else if(concluido(i))card.append(el('p','Separado: '+qtd(i.quantidade_separada,i.unidade_designada)+(i.motivo_divergencia?' · '+i.motivo_divergencia:'')));
   else card.append(el('p','Execução bloqueada. Consulte o administrador.','nota'));
   grupo.append(card);
  }
 }
 async function chamada(op,d){const c=new AbortController();ctrl=c;const timer=setTimeout(()=>c.abort(),30000);try{return await request(op,d,c.signal);}finally{clearTimeout(timer);if(ctrl===c)ctrl=null;}}
 async function ler(){const r=await chamada('coletor_listar',{});if(!vivo())return false;if(r.modo!=='DEPARTAMENTOS'||!Array.isArray(r.itens))throw Error('Lista inválida.');itens=r.itens;return true;}
 async function carregar(){if(ocupado||!vivo())return;travar(true);mensagem('Consultando tarefas…');try{if(await ler())mensagem('Tarefas atualizadas.');}catch(e){if(vivo()){itens=[];mensagem(e.message||'Consulta indisponível.');}}finally{if(vivo()){travar(false);render();}}}
 async function gravar(i,op,extra={}){if(ocupado||!vivo())return;travar(true);mensagem('Registrando…');try{const r=await chamada(op,{designacao_id:i.designacao_id,item_id:i.item_id,...extra});if(!vivo())return;if(r.modo!=='EXECUCAO'||r.item_id!==i.item_id||r.designacao_id!==i.designacao_id)throw Error('Registro não confirmado.');if(await ler())mensagem('Registro confirmado e atualizado na Produção.');}catch(e){if(vivo()){itens=[];mensagem('Registro não confirmado ou consulta indisponível. Atualize as tarefas antes de repetir.');}}finally{if(vivo()){travar(false);render();}}}
 busca.addEventListener('input',()=>{if(!ocupado)render();});busca.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(!ocupado)render();}});filtro.addEventListener('change',()=>{if(!ocupado)render();});carregar();return ()=>{encerrado=true;ctrl?.abort();itens=[];root.remove();};
}
