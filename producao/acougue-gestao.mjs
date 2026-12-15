// Gestão do açougue. Nenhuma informação de cliente ou catálogo fictício.
export function abrirGestaoAcougue({host,atual,validarServidor,pedidoInicial=''}) {
  const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n;};
  const bot=(t,f,cls='sec')=>{const n=el('button',t,cls);n.type='button';n.onclick=f;return n;};
  const root=el('div',null,'gestao-acougue');
  const cab=el('section',null,'painel'), h=el('h2','Gestão do açougue'), form=el('form',null,'gestao-acougue-filtros'), input=el('input');
  input.placeholder='Número do pedido';input.inputMode='numeric';input.maxLength=24;input.value=pedidoInicial;input.setAttribute('aria-label','Número do pedido');
  const buscar=bot('Pesquisar',()=>carregar()), limpar=bot('Limpar',()=>{input.value='';carregar();});
  const acesso=el('a','Abrir painel do açougue ↗','coletor-acesso-link');acesso.href='./coletor/index.html?modo=acougue';acesso.target='_blank';acesso.rel='noopener noreferrer';
  const status=el('p','','nota'), resultado=el('div',null,'gestao-acougue-pedidos');status.setAttribute('role','status');
  form.append(input,buscar,limpar);form.onsubmit=e=>{e.preventDefault();carregar();};
  cab.append(h,el('p','Acompanhe os itens, indisponibilidades e sugestões das designações iniciadas no painel.','nota'),form,acesso);
  root.append(cab,status,resultado);host.replaceChildren(root);
  let fechado=false,busy=false,dialogo=null,timer=null,rows=[],podeEnviar=false,filtro='';
  const vivo=()=>!fechado&&atual();
  const req=(op,dados)=>validarServidor({op:'gestao_acougue_'+op,dados},AbortSignal.timeout(35000));
  const estados={DESIGNADO:'Pendente',SEPARADO:'Preparado',DIVERGENCIA:'Indisponível / divergência',REVISAR:'Revisar origem',CANCELADA:'Cancelada',PENDENTE:'Aguardando preparo',PREPARADO:'Preparado',INDISPONIVEL:'Indisponível'};
  const fmt=(n,u)=>n==null?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:3})+' '+u;
  function label(t,n){const l=el('label',t);l.append(n);return l;}
  async function carregar(silencioso=false){
    if(!vivo()||busy||dialogo)return;
    const pedido=silencioso?filtro:input.value.trim();
    if(!/^\d{0,24}$/.test(pedido)){status.textContent='Informe somente os números do pedido.';return;}
    busy=true;buscar.disabled=true;limpar.disabled=true;
    if(!silencioso)status.textContent='Consultando designações…';
    try{
      const r=await req('listar',{pedido});
      if(!vivo())return;
      if(r.modo!=='GESTAO_ACOUGUE'||!Array.isArray(r.itens))throw Error('Consulta não confirmada.');
      rows=r.itens;podeEnviar=r.pode_enviar===true;filtro=pedido;render();status.textContent='Atualizado · '+new Date().toLocaleTimeString('pt-BR');
    }catch(e){if(vivo())status.textContent=e.message||'Não foi possível consultar.';}
    finally{busy=false;buscar.disabled=false;limpar.disabled=false;}
  }
  function render(){
    resultado.replaceChildren();
    const grupos=new Map();
    for(const i of rows){const k=i.loja+':'+i.pedido_id;if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(i);}
    if(!grupos.size){resultado.append(el('p','Nenhum pedido do açougue localizado.','nota'));return;}
    for(const grupo of grupos.values()){
      const box=el('section',null,'painel gestao-acougue-pedido'), first=grupo[0];
      const pend=grupo.filter(i=>i.situacao_separacao==='DESIGNADO').length,ok=grupo.filter(i=>i.situacao_separacao==='SEPARADO').length,falta=grupo.filter(i=>i.situacao_separacao==='DIVERGENCIA').length;
      box.append(el('h3','Pedido #'+first.pedido_id+' · Loja '+first.loja),el('p',ok+' preparados · '+pend+' pendentes · '+falta+' indisponíveis / divergências','nota'));
      for(const i of grupo){
        const linha=el('article',null,'gestao-acougue-item'), a=el('div'), st=el('div',null,'gestao-acougue-estado');
        a.append(el('strong',i.descricao),el('p','SKU '+(i.sku||'—')+' · EAN '+(i.ean||'—')+' · '+fmt(i.quantidade_designada,i.unidade_designada),'nota'),el('p','Designação #'+i.designacao_id+' · '+(i.separador||'—')+' · '+(i.canal_inicio==='ACOUGUE'?'Açougue':i.iniciado_coletor_em?'Origem anterior não identificada':'A iniciar'),'nota'));
        if(i.observacao)a.append(el('p',i.observacao));if(i.motivo_divergencia)a.append(el('p',i.motivo_divergencia,'nota'));
        st.append(el('strong',estados[i.situacao_separacao]||i.situacao_separacao),el('p',i.concluido_em?'Registrado: '+new Date(i.concluido_em).toLocaleString('pt-BR'):'','nota'));
        if(i.quantidade_separada!=null)st.append(el('p','Registrado: '+fmt(i.quantidade_separada,i.unidade_designada),'nota'));
        if(podeEnviar&&i.canal_inicio==='ACOUGUE'&&!i.finalizado_em&&['DESIGNADO','DIVERGENCIA'].includes(i.situacao_separacao)&&!(i.sugestoes||[]).some(s=>['PENDENTE','PREPARADO'].includes(s.situacao)))st.append(bot('Enviar sugestão',()=>enviar(i)));
        linha.append(a,st);
        for(const s of i.sugestoes||[]){const alt=el('div',null,'gestao-acougue-alternativa');alt.append(el('strong',s.descricao+' · '+(estados[s.situacao]||s.situacao)),el('p','SKU '+s.sku+' · EAN '+s.ean+' · '+fmt(s.quantidade,s.unidade),'nota'),el('p',s.observacao||'Sem observação'),el('p',(s.origem==='GESTAO'?'Portal':'Açougue')+' · Enviada '+new Date(s.criado_em).toLocaleString('pt-BR')+(s.concluido_em?' · Resolvida '+new Date(s.concluido_em).toLocaleString('pt-BR'):''),'nota'));linha.append(alt);}
        box.append(linha);
      }
      resultado.append(box);
    }
  }
  function enviar(i){
    if(dialogo||busy||!podeEnviar)return;
    const d=el('dialog',null,'gestao-acougue-dialog'), codigo=el('input'), lista=el('div'), obs=el('textarea'), qtd=el('input'), aviso=el('p','','nota');let produto=null,ocupado=false;
    codigo.placeholder='Nome, SKU ou EAN';codigo.maxLength=100;obs.maxLength=300;obs.rows=3;qtd.inputMode='decimal';qtd.placeholder='Quantidade';qtd.hidden=true;
    const base={designacao_id:i.designacao_id,item_id:i.item_id};
    const buscarProduto=bot('Buscar produto',async()=>{
      if(ocupado||codigo.value.trim().length<2)return;
      ocupado=true;produto=null;qtd.hidden=true;lista.textContent='Consultando…';
      try{
        const r=await req('buscar',{...base,codigo:codigo.value.trim()});
        if(dialogo!==d||!vivo())return;
        lista.replaceChildren();
        if(!r.produtos?.length){lista.textContent='Nenhum produto localizado.';return;}
        for(const p of r.produtos)lista.append(bot(p.descricao+' · SKU '+p.sku+' · EAN '+p.ean,()=>{
          produto=p;lista.textContent=p.descricao+' · SKU '+p.sku+' · EAN '+p.ean;qtd.hidden=false;qtd.placeholder='Quantidade ('+p.unidade+')';
          qtd.value=p.unidade===i.unidade_designada?String(Number(i.quantidade_designada)-Number(i.quantidade_separada||0)).replace('.',','):'';
        }));
      }catch(e){if(dialogo===d)lista.textContent=e.message||'Consulta indisponível.';}finally{ocupado=false;}
    });
    codigo.oninput=()=>{produto=null;lista.replaceChildren();qtd.hidden=true;};
    const salvar=bot('Enviar ao açougueiro',async()=>{
      const n=qtd.value.trim().replace(',','.');
      if(ocupado||!produto)return;
      if(!/^\d+(?:\.\d{1,3})?$/.test(n)||Number(n)<=0||(produto.unidade==='UN'&&!Number.isInteger(Number(n)))){aviso.textContent='Informe a quantidade válida da sugestão.';return;}
      ocupado=true;salvar.disabled=true;buscarProduto.disabled=true;
      try{const r=await req('enviar',{...base,sugestao:produto.sku,motivo:obs.value.trim(),quantidade_sugestao:n});if(r.modo!=='SUGESTAO_ENVIADA'||!r.sugestao_id)throw Error('Envio não confirmado.');if(vivo()&&dialogo===d){d.close();status.textContent='Sugestão enviada.';}}
      catch(e){if(dialogo===d)aviso.textContent=e.message||'Envio não confirmado.';}
      finally{ocupado=false;salvar.disabled=false;buscarProduto.disabled=false;}
    },'');
    d.append(el('h2','Enviar sugestão'),el('p','Pedido #'+i.pedido_id+' · '+i.descricao),label('Produto sugerido',codigo),buscarProduto,lista,qtd,label('Observação de preparo',obs),aviso,salvar,bot('Voltar',()=>{if(!ocupado)d.close();}));
    d.addEventListener('cancel',e=>{if(ocupado)e.preventDefault();});
    d.addEventListener('close',()=>{dialogo=null;d.remove();if(vivo())carregar();});
    root.append(d);dialogo=d;d.showModal();
  }
  carregar();timer=setInterval(()=>{if(document.visibilityState==='visible')carregar(true);},15000);
  const fechar=()=>{fechado=true;clearInterval(timer);dialogo?.close();root.remove();};
  fechar.podeNavegar=()=>!dialogo&&!busy;
  return fechar;
}
