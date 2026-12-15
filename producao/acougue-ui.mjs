// Painel de preparo DEV. Reutiliza as designações e operações autorizadas do coletor.
import { referenciaUnidadesPeso, textoReferenciaUnidadesPeso } from './coletor-ui.mjs?v=29-revalidar';

const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
const cmp = (a,b) => String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR', {numeric:true,sensitivity:'base'});
const id = i => i._avulsa ? 'avulsa:'+i._avulsa.id : String(i.designacao_id) + ':' + String(i.item_id) + (i._sug ? ':s'+i._sug.id : '');
const pedido = i => [i.loja_id,i.pedido_id].join(':');
const pendente = i => ['DESIGNADO','EM_SEPARACAO'].includes(i.situacao_separacao) && !i.finalizado_em;
const carne = i => norm(i.departamento) === 'ACOUGUE';
const decimal = v => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v)>=0 ? Number(v) : null;
const moeda = v => v === null ? 'Não informado' : v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const peso = (v,u) => Number(v).toLocaleString('pt-BR',{minimumFractionDigits:u==='KG'?3:0,maximumFractionDigits:3})+' '+(u==='KG'?'kg':u);
export function valoresAcougue(i) {
  const total=decimal(i.valor_origem), qtd=decimal(i.qtd_origem), informado=decimal(i.preco_venda), designada=decimal(i.quantidade_designada);
  const unit=total!==null && qtd>0 ? total/qtd : informado;
  const porcao=total!==null && qtd===designada ? total : unit!==null && designada!==null ? unit*designada : null;
  return {unit,porcao,estimada:!(total!==null && qtd===designada)};
}
export function filaAcougue(rows) {
  return rows.filter(i=>carne(i)&&pendente(i)).sort((a,b)=>
    (a.designacao_enviada_em&&b.designacao_enviada_em?cmp(a.designacao_enviada_em,b.designacao_enviada_em):0)||cmp(a.designacao_id,b.designacao_id)||
    cmp(a.loja_id,b.loja_id)||cmp(a.pedido_id,b.pedido_id)||
    cmp(a.descricao,b.descricao)||cmp(a.item_id,b.item_id));
}

export function abrirAcougue({host,atual,request,receberAtualizacao,aoMudarDesignacao}) {
  const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n;};
  const bot=(t,fn,cls='sec')=>{const n=el('button',t,cls);n.type='button';n.onclick=fn;return n;};
  const root=el('div',null,'acougue-painel');
  const top=el('div',null,'acougue-topo'), status=el('p','','acougue-status'), body=el('div');
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  let rows=[], avulsas=[], bloqueadas=[], atualId='', busy=false, encerrado=false, valido=false, modal=null, timer=null;
  const vivo=()=>!encerrado&&atual();
  const atualizar=bot('Atualizar',()=>carregar());
  const cheia=bot('Tela cheia',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{status.textContent='Tela cheia indisponível neste dispositivo.';}});
  const hist=bot('Histórico',()=>historico());
  top.append(el('h2','Preparo de carnes'),atualizar,hist,cheia);
  root.append(top,status,body);host.replaceChildren(root);
  function bloquear(v){busy=v;for(const b of root.querySelectorAll('button'))b.disabled=v;atualizar.disabled=v;}
  async function ler(){
    const [r,av]=await Promise.all([request('coletor_listar',{}),request('acougue_avulsas',{})]);
    if(!vivo())return false;
    if(r.modo!=='DEPARTAMENTOS'||!Array.isArray(r.itens))throw Error('Lista inválida.');
    if(av.modo!=='AVULSAS_ACOUGUE'||!Array.isArray(av.avulsas))throw Error('Fila avulsa indisponível.');
    avulsas=av.avulsas;bloqueadas=r.bloqueadas||[];
    rows=r.itens.filter(carne);valido=true;
    const i=fila()[0];
    if(i && !i._avulsa && !i.canal_inicio && !i.finalizado_em){
      const a=await request('coletor_abrir',{designacao_id:i.designacao_id});
      if(a.modo!=='ABERTURA'||a.designacao_id!==i.designacao_id)throw Error('Abertura não confirmada.');
      const novo=await request('coletor_listar',{});
      if(!vivo())return false;
      if(novo.modo!=='DEPARTAMENTOS'||!Array.isArray(novo.itens))throw Error('Lista inválida.');
      rows=novo.itens.filter(carne);
    }
    return true;
  }
  async function carregar(silencioso=false){
    if(!vivo()||busy||modal)return;
    bloquear(true);
    if(!silencioso)status.textContent='Consultando designações…';
    try{if(await ler()){status.textContent=bloqueadas.length?'Registros locais preservados. Designações aguardando conciliação: '+bloqueadas.map(x=>'#'+x).join(', '):'Fila atualizada.';render();}}
    catch(e){valido=false;status.textContent='Consulta não confirmada. Atualize antes de preparar.';render();}
    finally{if(vivo())bloquear(false);}
  }
  function card(label,value){
    const n=el('div',null,'acougue-dado');n.append(el('span',label),el('strong',value));return n;
  }
  function fila(){
    const orig=filaAcougue(rows);
    const alternativas=rows.filter(i=>!i.finalizado_em&&i.situacao_separacao!=='REVISAR')
      .flatMap(i=>(i.sugestoes||[]).filter(s=>s.situacao==='PENDENTE'&&s.decisao_cliente==='APROVADA'&&s.quantidade_autorizada!=null).map(s=>({...i,_sug:s,descricao:s.descricao,sku:s.sku,ean:s.ean,quantidade_designada:s.quantidade_autorizada,unidade_designada:s.unidade,observacao:s.observacao_autorizada})))
      .sort((a,b)=>cmp(a._sug.decisao_em||a._sug.criado_em,b._sug.decisao_em||b._sug.criado_em)||cmp(a._sug.id,b._sug.id));
    const livres=avulsas.filter(s=>s.situacao==='PENDENTE').map(s=>({...s,_avulsa:s,_sug:s,designacao_id:null,item_id:null,quantidade_designada:s.quantidade,unidade_designada:s.unidade}));
    const prioritarias=[...livres,...alternativas].sort((a,b)=>cmp(a._sug.decisao_em||a._sug.criado_em,b._sug.decisao_em||b._sug.criado_em)||cmp(id(a),id(b)));
    const all=[...prioritarias,...orig.filter(i=>!alternativas.some(s=>s.designacao_id===i.designacao_id&&s.item_id===i.item_id))];
    const atual=all.find(i=>id(i)===atualId);
    // Preserve only the item already displayed; all others follow priority then chronological designation order.
    const f=atual?[atual,...all.filter(i=>id(i)!==atualId)]:all;
    atualId=f[0]?id(f[0]):'';return f;
  }
  function render(){
    if(!vivo())return;
    body.replaceChildren();
    const f=fila(),i=f[0], ativos=rows.filter(x=>!x.finalizado_em);
    const resumo=el('div',null,'acougue-resumo');
    resumo.append(card('Pendentes',String(f.length)),card('Preparados',String(ativos.filter(x=>x.situacao_separacao==='SEPARADO').length+avulsas.filter(x=>x.situacao==='PREPARADO').length)),card('Faltas / divergências',String(ativos.filter(x=>x.situacao_separacao==='DIVERGENCIA').length+avulsas.filter(x=>x.situacao==='INDISPONIVEL').length)));
    body.append(resumo);
    const esperando=ativos.filter(x=>x.aguardando_cliente===true);if(esperando.length)body.append(el('p',esperando.length+' sugestão(ões) aguardando confirmação do cliente ou dos detalhes na gestão. Continue os outros preparos.','acougue-sugestao-destaque'));
    const revisao=ativos.filter(x=>x.situacao_separacao==='REVISAR');
    if(revisao.length)body.append(el('p',revisao.length+' item(ns) em revisão de origem. Consulte a gestão antes de preparar.','acougue-alerta'));
    if(!i){const c=el('section',null,'painel');c.append(el('h2',valido?'Nenhum preparo pendente':'Fila indisponível'),el('p','Aguardando designações do açougue ou sugestões avulsas enviadas ao usuário.'));body.append(c);}
    else{
      aoMudarDesignacao?.(i.iniciado_coletor_em?i.designacao_id:'');
      const layout=el('div',null,'acougue-layout'), main=el('article',null,'painel acougue-atual'), aside=el('aside',null,'painel acougue-lateral');
      const mesmos=ativos.filter(x=>x.designacao_id===i.designacao_id&&pedido(x)===pedido(i));
      const cab=el('div',null,'acougue-cabecalho');
      cab.append(el('span',i._sug?'SUGESTÃO · PRIORIDADE':'PREPARO ATUAL'),el('span','Pedido #'+i.pedido_id+(i._avulsa?' · Avulsa':i._sug?' · Alternativa autorizada': ' · '+Math.min(mesmos.length,mesmos.filter(x=>x.concluido_em).length+1)+' de '+mesmos.length)));
      main.append(cab);
      const produto=el('div',null,'acougue-produto');
      produto.append(el('h1',i.descricao),el('p','SKU '+(i.sku||'—')+' · EAN '+(i.ean||'—'),'acougue-codigo'));
      if(i._avulsa)produto.append(el('p','Sugestão avulsa do portal · sem designação','acougue-sugestao-destaque'));else if(i._sug)produto.append(el('p','Cliente autorizou · Original: '+(rows.find(x=>x.designacao_id===i.designacao_id&&x.item_id===i.item_id)?.descricao||'—'),'acougue-sugestao-destaque'));
      const quantidade=el('div',null,'acougue-peso');
      quantidade.append(el('strong',Number(i.quantidade_designada).toLocaleString('pt-BR',{minimumFractionDigits:i.unidade_designada==='KG'?3:0,maximumFractionDigits:3})),el('span',i.unidade_designada==='KG'?'kg':i.unidade_designada));
      produto.append(quantidade);
      const unidades=i._sug?null:referenciaUnidadesPeso(i);if(unidades)produto.append(el('p',textoReferenciaUnidadesPeso(i)));
      const v=i._avulsa?{unit:decimal(i.valor_unitario),porcao:decimal(i.valor_unitario)===null?null:Number(i.valor_unitario)*Number(i.quantidade_designada),estimada:false}:i._sug?{unit:null,porcao:null,estimada:false}:valoresAcougue(i), precos=el('div',null,'acougue-precos');
      if(!i._sug){precos.append(card(i.unidade_designada==='KG'?'Valor do kg':'Valor unitário',moeda(v.unit)),card('Valor da porção'+(v.estimada?' (estimado)':''),moeda(v.porcao)));produto.append(precos);}
      const obs=el('div',null,'acougue-obs');obs.append(el('small',i._sug?'PREPARO AUTORIZADO PELO CLIENTE':'OBSERVAÇÃO DE PREPARO'),el('p',i.observacao||(i._sug?'Sem instrução especial de corte ou preparo.':'Sem observação informada.')));produto.append(obs);
      const meta=el('div',null,'acougue-meta');
      meta.append(card('Pedido','#'+i.pedido_id),card('Rota',i.rota||'—'),card('Loja',i.loja||'—'),card('Origem',i._avulsa?'Sugestão avulsa':'#'+i.designacao_id));
      produto.append(meta);main.append(produto);
      const a=el('div',null,'acougue-acoes');
      a.append(bot('Indisponível',()=>i._sug?resolver(i,'INDISPONIVEL'):indisponivel(i),'acougue-falta'),bot('Preparado',()=>i._sug?resolver(i,'PREPARADO'):confirmar(i),'acougue-ok'));main.append(a);
      if(!valido)main.append(el('p','Atualize a fila antes de confirmar.','acougue-alerta'));
      const cabFila=el('div',null,'acougue-lateral-topo');
      cabFila.append(el('h2','Próximos preparos'),el('p',Math.max(0,f.length-1)+' na fila · '+mesmos.filter(x=>x.concluido_em).length+' de '+mesmos.length+' itens do pedido registrados.'));
      const lista=el('div',null,'acougue-lista');
      for(const [pos,x] of f.slice(1).entries()){
        const n=el('div',null,'acougue-fila'), texto=el('div');
        texto.append(el('strong',(x._sug?'SUGESTÃO · ':'')+x.descricao),el('p','Pedido #'+x.pedido_id+' · '+(x.rota||'—')+(x.designacao_id?' · Designação #'+x.designacao_id:' · Avulsa')));
        if(x.observacao)texto.append(el('p',x.observacao));
        n.append(el('span',String(pos+2).padStart(2,'0'),'acougue-num'),texto,el('span',peso(x.quantidade_designada,x.unidade_designada),'acougue-fila-peso'));lista.append(n);
      }
      if(f.length===1)lista.append(el('p','Nenhum outro preparo na fila.','nota'));
      aside.append(cabFila,lista,el('div','Por ordem de envio das designações · pedido · produto','acougue-lateral-rodape'));
      layout.append(main,aside);body.append(layout);
    }
    const comSug=ativos.flatMap(x=>(x.sugestoes||[]).filter(s=>s.situacao!=='PENDENTE').map(s=>({x,s})));
    if(comSug.length){const n=el('section',null,'painel acougue-sugestoes');n.append(el('h2','Sugestões registradas'));for(const {x,s} of comSug)n.append(el('p','Pedido #'+x.pedido_id+' · '+s.descricao+' · '+s.situacao+' · SKU '+s.sku+' · EAN '+s.ean+' · '+(s.observacao_autorizada||'Sem instrução especial')));body.append(n);}
    const grupos=new Map();for(const x of ativos){if(!grupos.has(x.designacao_id))grupos.set(x.designacao_id,[]);grupos.get(x.designacao_id).push(x);}
    for(const [d,g] of grupos)if(g.every(x=>['SEPARADO','DIVERGENCIA'].includes(x.situacao_separacao))&&!g.some(x=>x.aguardando_cliente||(x.sugestoes||[]).some(s=>s.situacao==='PENDENTE'))){body.append(bot('Finalizar designação #'+d,()=>finalizar(d),'sec'));}
  }
  function dialog(titulo){
    if(modal)modal.close();
    const d=el('dialog',null,'acougue-dialog');d.append(el('h2',titulo));root.append(d);modal=d;
    d.addEventListener('close',()=>{if(modal===d)modal=null;d.remove();});d.showModal();return d;
  }
  function label(t,input){const n=el('label',t);n.append(input);return n;}
  function confirmar(i){
    if(!valido||busy)return;
    baixar(i,String(i.quantidade_designada),'','');
  }
  function indisponivel(i){
    if(!valido||busy)return;
    const d=dialog('Produto indisponível'), codigo=el('input'), obs=el('textarea'), preparo=el('textarea'), result=el('div',null,'acougue-catalogo'), aviso=el('p','','acougue-alerta'), qtd=el('input');
    codigo.placeholder='Nome, SKU, EAN ou código de balança';codigo.maxLength=100;obs.maxLength=300;obs.rows=2;preparo.maxLength=300;preparo.rows=2;preparo.placeholder='Corte ou preparo sugerido (opcional)';qtd.inputMode='decimal';qtd.hidden=true;
    result.setAttribute('aria-live','polite');
    const preparoLabel=label('Corte / preparo sugerido (opcional)',preparo);preparoLabel.hidden=true;
    let sugestao=null, buscando=false, espera=null, revisao=0, repetir=false;
    const vigente=()=>vivo()&&modal===d&&d.open;
    d.append(el('p',i.descricao+' · '+peso(i.quantidade_designada,i.unidade_designada)+' · Pedido #'+i.pedido_id));
    function agendar(){
      clearTimeout(espera);
      if(!vigente()||codigo.value.trim().length<2)return;
      espera=setTimeout(()=>{espera=null;consultar();},350);
    }
    async function consultar(){
      if(!vigente()||codigo.value.trim().length<2||sugestao)return;
      if(buscando){repetir=true;return;}
      const c=codigo.value.trim(), v=revisao;
      buscando=true;repetir=false;result.textContent='Consultando…';
      try{
        const r=await request('acougue_buscar',{designacao_id:i.designacao_id,item_id:i.item_id,codigo:c},AbortSignal.timeout(12000));
        if(!vigente()||v!==revisao||codigo.value.trim()!==c)return;
        result.replaceChildren();
        if(r.modo!=='CATALOGO_ACOUGUE'||!Array.isArray(r.produtos))throw Error('Consulta não confirmada.');
        if(!r.produtos.length){result.textContent='Nenhum produto localizado.';return;}
        for(const p of r.produtos){
          const n=bot('',()=>{
            revisao++;clearTimeout(espera);repetir=false;sugestao=p;
            result.replaceChildren(el('strong',p.descricao),el('p','SKU '+p.sku+' · EAN '+p.ean,'nota'));
            preparoLabel.hidden=false;qtd.hidden=false;qtd.placeholder='Quantidade da sugestão ('+p.unidade+')';qtd.setAttribute('aria-label',qtd.placeholder);
            qtd.value=p.unidade===i.unidade_designada?String(i.quantidade_designada).replace('.',','):'';aviso.textContent='';
          },'sec acougue-catalogo-item');
          n.append(el('strong',p.descricao),el('span','SKU '+p.sku+' · EAN '+p.ean+(p.prioridade===1?' · Código de balança':'')));
          result.append(n);
        }
      }catch{if(vigente()&&v===revisao)result.textContent='Consulta indisponível. Toque em buscar para tentar novamente.';}
      finally{buscando=false;if(repetir&&vigente()&&!sugestao){repetir=false;agendar();}}
    }
    const buscar=bot('Buscar novamente',()=>{clearTimeout(espera);espera=null;consultar();});
    codigo.addEventListener('input',()=>{
      revisao++;sugestao=null;repetir=false;clearTimeout(espera);espera=null;qtd.hidden=true;qtd.value='';preparoLabel.hidden=true;preparo.value='';aviso.textContent='';
      result.textContent=codigo.value.trim().length<2?'Digite ao menos dois caracteres.':'Buscando produtos…';agendar();
    });
    codigo.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();buscar.click();}});
    d.addEventListener('close',()=>{revisao++;clearTimeout(espera);repetir=false;});
    d.append(label('Sugestão (opcional)',codigo),el('p','A busca começa automaticamente. Para produtos de peso, digite também o EAN sem o último dígito.','nota'),result,buscar,qtd,preparoLabel,label('Motivo da indisponibilidade (opcional)',obs),aviso);
    d.append(bot('Registrar indisponibilidade',()=>{
      if(codigo.value.trim()&&!sugestao){aviso.textContent='Selecione um produto ou limpe o código para registrar sem sugestão.';return;}
      const quantidade=qtd.value.trim().replace(',','.');
      if(sugestao&&(!/^\d+(?:\.\d{1,3})?$/.test(quantidade)||Number(quantidade)<=0||(sugestao.unidade==='UN'&&!Number.isInteger(Number(quantidade))))){aviso.textContent='Informe a quantidade da alternativa.';return;}
      const s=sugestao?.sku||'';d.close();baixar(i,'0',obs.value.trim()||'Indisponível no açougue',s,quantidade,s?preparo.value.trim():'');
    },'acougue-falta'),bot('Voltar',()=>d.close()));
    codigo.focus();
  }
  async function resolver(i,situacao){
    if(!vivo()||busy||!valido)return;
    bloquear(true);valido=false;
    try{
      const r=i._avulsa?await request('acougue_resolver_avulsa',{id:String(i._avulsa.id),situacao}):await request('acougue_resolver',{designacao_id:i.designacao_id,item_id:i.item_id,sugestao_id:String(i._sug.id),situacao,decisao_em:i._sug.decisao_em});
      if(i._avulsa?(r.modo!=='AVULSA_RESOLVIDA'||r.id!==String(i._avulsa.id)):(r.modo!=='SUGESTAO_RESOLVIDA'||r.sugestao_id!==String(i._sug.id)))throw Error('Registro não confirmado.');
      atualId='';if(await ler()){render();status.textContent='Sugestão registrada.';}
    }catch(e){valido=false;status.textContent=e.message||'Atualize antes de repetir.';render();}
    finally{if(vivo())bloquear(false);}
  }
  async function baixar(i,quantidade,motivo,sugestao,quantidade_sugestao='',observacao_sugestao=''){
    if(!vivo()||busy||!valido)return;
    bloquear(true);valido=false;
    status.textContent='Registrando preparo…';
    try{
      if(!await ler())return;
      const x=rows.find(r=>id(r)===id(i));
      if(!x||!pendente(x)||String(x.revisao_execucao)!==String(i.revisao_execucao)||String(x.revisao_conferencia)!==String(i.revisao_conferencia))throw Error('Item alterado. Confira a fila atualizada.');
      if(!x.canal_inicio){const a=await request('coletor_abrir',{designacao_id:x.designacao_id});if(a.modo!=='ABERTURA'||a.designacao_id!==x.designacao_id)throw Error('Abertura não confirmada.');}
      const r=await request('coletor_baixar',{designacao_id:x.designacao_id,item_id:x.item_id,quantidade:String(quantidade),motivo,sugestao,quantidade_sugestao,observacao_sugestao});
      if(r.modo!=='EXECUCAO'||r.item_id!==x.item_id||r.designacao_id!==x.designacao_id)throw Error('Registro não confirmado.');
      atualId='';valido=false;
      if(await ler()){render();status.textContent=r.local?'Registro salvo no equipamento, aguardando sincronização.':(sugestao?'Sugestão enviada à gestão. Aguarde a autorização do cliente.':'Registro confirmado no portal.');}
    }catch(e){valido=false;status.textContent=e.message||'Registro não confirmado. Atualize antes de repetir.';render();}
    finally{if(vivo())bloquear(false);}
  }
  async function finalizar(d){
    if(busy||!valido||!confirm('Finalizar somente a etapa operacional da designação #'+d+'?'))return;
    bloquear(true);valido=false;
    try{const r=await request('coletor_finalizar',{designacao_id:d});if(r.modo!=='FINALIZACAO'||r.designacao_id!==d||!r.finalizado_em)throw Error('Finalização não confirmada.');if(await ler()){render();status.textContent=r.local?'Finalização aguardando sincronização.':'Designação finalizada.';}}
    catch(e){status.textContent=e.message||'Confira a lista antes de repetir.';render();}
    finally{if(vivo())bloquear(false);}
  }
  function historico(){
    const d=dialog('Histórico de preparos'), data=el('input');data.type='date';data.value=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});const lista=el('div');
    function desenhar(){lista.replaceChildren();for(const x of rows.filter(i=>i.concluido_em&&new Date(i.concluido_em).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})===data.value)){lista.append(el('p',x.descricao+' · Pedido #'+x.pedido_id+' · '+peso(x.quantidade_separada,x.unidade_designada)+' · '+new Date(x.concluido_em).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo'})));}for(const s of avulsas.filter(x=>x.concluido_em&&new Date(x.concluido_em).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})===data.value))lista.append(el('p','Avulsa · '+s.descricao+' · Pedido #'+s.pedido_id+' · '+s.situacao));if(!lista.childNodes.length)lista.append(el('p','Nenhum registro nesta data.'));}
    data.onchange=desenhar;d.append(label('Data',data),lista,bot('Fechar',()=>d.close()));desenhar();
  }
  receberAtualizacao?.(r=>{if(vivo()&&!busy&&!modal){rows=r.filter(carne);valido=true;render();}});
  carregar();timer=setInterval(()=>{if(document.visibilityState==='visible'&&navigator.onLine)carregar(true);},20000);
  return ()=>{encerrado=true;clearInterval(timer);modal?.close();root.remove();};
}
