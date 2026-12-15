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
  const nova=bot('Nova sugestão avulsa',()=>enviar(),'');nova.hidden=true;
  cab.append(h,el('p','Acompanhe a produção e envie preparos avulsos, inclusive sem designação.','nota'),form,nova,acesso);
  root.append(cab,status,resultado);host.replaceChildren(root);
  let fechado=false,busy=false,dialogo=null,timer=null,rows=[],avulsas=[],lojas=[],destinatarios=[],podeEnviar=false,filtro='';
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
      const [r,a]=await Promise.all([req('listar',{pedido}),req('avulsas',{pedido})]);
      if(!vivo())return;
      if(r.modo!=='GESTAO_ACOUGUE'||!Array.isArray(r.itens))throw Error('Consulta não confirmada.');
      if(a.modo!=='AVULSAS_ACOUGUE'||!Array.isArray(a.avulsas))throw Error('Consulta de avulsas não confirmada.');rows=r.itens;avulsas=a.avulsas;lojas=a.lojas||[];destinatarios=a.destinatarios||[];podeEnviar=a.pode_enviar===true;nova.hidden=!podeEnviar;filtro=pedido;render();status.textContent='Atualizado · '+new Date().toLocaleTimeString('pt-BR');
    }catch(e){if(vivo())status.textContent=e.message||'Não foi possível consultar.';}
    finally{busy=false;buscar.disabled=false;limpar.disabled=false;}
  }
  function render(){
    resultado.replaceChildren();
    const grupos=new Map();
    for(const i of rows){const k=i.loja+':'+i.pedido_id;if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(i);}
    if(!grupos.size&&!avulsas.length){resultado.append(el('p','Nenhum pedido ou sugestão localizado.','nota'));return;}
    if(avulsas.length){const b=el('section',null,'painel');b.append(el('h3','Sugestões avulsas'));for(const s of avulsas){const linha=el('article',null,'gestao-acougue-item'),a=el('div'),st=el('div',null,'gestao-acougue-estado');a.append(el('strong','Pedido #'+s.pedido_id+' · '+s.descricao),el('p','SKU '+s.sku+' · EAN '+s.ean+' · '+fmt(s.quantidade,s.unidade),'nota'),el('p','Loja '+s.loja+' · '+s.separador,'nota'),el('p',s.observacao||'Sem observação'));st.append(el('strong',estados[s.situacao]||s.situacao),el('p','Enviada '+new Date(s.criado_em).toLocaleString('pt-BR'),'nota'));if(s.concluido_em)st.append(el('p','Resolvida '+new Date(s.concluido_em).toLocaleString('pt-BR'),'nota'));linha.append(a,st);b.append(linha);}resultado.append(b);}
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
    const d=el('dialog',null,'gestao-acougue-dialog'), pedido=el('input'), loja=el('select'), sep=el('select'), produto=el('input'),sku=el('input'),ean=el('input'),un=el('select'),qtd=el('input'),valor=el('input'),obs=el('textarea'),aviso=el('p','','nota');
    let ocupado=false;const chave=crypto.randomUUID();
    const opt=(s,v,t)=>{const o=el('option',t);o.value=v;s.append(o);};
    pedido.inputMode='numeric';pedido.maxLength=24;pedido.value=i?.pedido_id||input.value.trim();produto.maxLength=200;sku.maxLength=64;ean.maxLength=64;qtd.inputMode='decimal';valor.inputMode='decimal';obs.maxLength=300;obs.rows=3;
    opt(loja,'','Selecione a loja');for(const l of lojas)opt(loja,l.id,l.rotulo);if(lojas.length===1)loja.value=lojas[0].id;
    function destinos(){sep.replaceChildren();opt(sep,'','Selecione o açougueiro');const ds=destinatarios.filter(x=>x.lojas.includes(loja.value));for(const x of ds)opt(sep,x.id,x.nome);if(ds.length===1)sep.value=ds[0].id;}
    loja.onchange=destinos;destinos();opt(un,'KG','Quilograma (kg)');opt(un,'UN','Unidade (UN)');
    const campos=[pedido,loja,sep,produto,sku,ean,un,qtd,valor,obs];
    const salvar=bot('Enviar ao açougueiro',async()=>{
      if(ocupado)return;
      const n=qtd.value.trim().replace(',','.'),v=valor.value.trim().replace(',','.');
      if(!/^\d{1,24}$/.test(pedido.value.trim())||!loja.value||!sep.value||!produto.value.trim()||!sku.value.trim()||!ean.value.trim()||!/^\d{1,11}(?:\.\d{1,3})?$/.test(n)||Number(n)<=0||(un.value==='UN'&&!Number.isInteger(Number(n)))||(v&&!/^\d{1,10}(?:\.\d{1,2})?$/.test(v))){aviso.textContent='Preencha pedido, loja, açougueiro, produto, SKU, EAN e quantidade válida.';return;}
      ocupado=true;salvar.disabled=true;campos.forEach(x=>x.disabled=true);
      try{const r=await req('enviar_avulsa',{chave,pedido:pedido.value.trim(),loja:loja.value,separador:sep.value,descricao:produto.value.trim(),sku:sku.value.trim(),ean:ean.value.trim(),unidade:un.value,quantidade:n,valor_unitario:v,observacao:obs.value.trim()});if(r.modo!=='AVULSA_ENVIADA'||!r.id)throw Error('Envio não confirmado.');if(vivo()&&dialogo===d){input.value=pedido.value.trim();d.close();status.textContent='Sugestão avulsa enviada.';}}
      catch(e){if(dialogo===d)aviso.textContent=(e.message||'Envio não confirmado.')+' Consulte a fila antes de criar outra sugestão.';}
      finally{ocupado=false;salvar.disabled=false;campos.forEach(x=>x.disabled=false);}
    },'');
    d.append(el('h2','Nova sugestão avulsa'),el('p','Informe o pedido manualmente. Nenhuma designação ou pedido será criado.','nota'),label('Número do pedido',pedido),label('Loja',loja),label('Açougueiro',sep),label('Produto',produto),label('SKU',sku),label('EAN',ean),label('Unidade',un),label('Quantidade / peso',qtd),label('Valor do kg / unidade (opcional)',valor),label('Observação de preparo',obs),aviso,salvar,bot('Voltar',()=>{if(!ocupado)d.close();}));
    d.addEventListener('cancel',e=>{if(ocupado)e.preventDefault();});
    d.addEventListener('close',()=>{dialogo=null;d.remove();if(vivo())carregar();});
    root.append(d);dialogo=d;d.showModal();
  }
  carregar();timer=setInterval(()=>{if(document.visibilityState==='visible')carregar(true);},15000);
  const fechar=()=>{fechado=true;clearInterval(timer);dialogo?.close();root.remove();};
  fechar.podeNavegar=()=>!dialogo&&!busy;
  return fechar;
}
