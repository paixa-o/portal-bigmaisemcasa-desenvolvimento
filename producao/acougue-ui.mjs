// Painel de preparo DEV. Reutiliza as designações e operações autorizadas do coletor.
import { referenciaUnidadesPeso, textoReferenciaUnidadesPeso } from './coletor-ui.mjs?v=29-revalidar';

const norm = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
const cmp = (a,b) => String(a ?? '').localeCompare(String(b ?? ''), 'pt-BR', {numeric:true,sensitivity:'base'});
const id = i => String(i.designacao_id) + ':' + String(i.item_id);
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
    cmp(a.data_prevista,b.data_prevista)||cmp(a.loja_id,b.loja_id)||cmp(a.pedido_id,b.pedido_id)||
    cmp(a.descricao,b.descricao)||cmp(a.item_id,b.item_id));
}

export function abrirAcougue({host,atual,request,receberAtualizacao,aoMudarDesignacao}) {
  const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n;};
  const bot=(t,fn,cls='sec')=>{const n=el('button',t,cls);n.type='button';n.onclick=fn;return n;};
  const root=el('div',null,'acougue-painel');
  const top=el('div',null,'acougue-topo'), status=el('p','','acougue-status'), body=el('div');
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  let rows=[], atualId='', pedidoAtual='', busy=false, encerrado=false, valido=false, modal=null, timer=null;
  const vivo=()=>!encerrado&&atual();
  const atualizar=bot('Atualizar',()=>carregar());
  const cheia=bot('Tela cheia',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{status.textContent='Tela cheia indisponível neste dispositivo.';}});
  const hist=bot('Histórico',()=>historico());
  top.append(el('h2','Preparo de carnes'),atualizar,hist,cheia);
  root.append(top,status,body);host.replaceChildren(root);
  function bloquear(v){busy=v;for(const b of root.querySelectorAll('button'))b.disabled=v;atualizar.disabled=v;}
  async function ler(){
    const r=await request('coletor_listar',{});
    if(!vivo())return false;
    if(r.modo!=='DEPARTAMENTOS'||!Array.isArray(r.itens))throw Error('Lista inválida.');
    rows=r.itens.filter(carne);valido=true;return true;
  }
  async function carregar(silencioso=false){
    if(!vivo()||busy||modal)return;
    bloquear(true);
    if(!silencioso)status.textContent='Consultando designações…';
    try{if(await ler()){status.textContent='Designações reais atualizadas.';render();}}
    catch(e){valido=false;status.textContent='Consulta não confirmada. Atualize antes de preparar.';render();}
    finally{if(vivo())bloquear(false);}
  }
  function card(label,value){
    const n=el('div',null,'acougue-dado');n.append(el('span',label),el('strong',value));return n;
  }
  function fila(){
    const all=filaAcougue(rows);
    const atual=all.find(i=>id(i)===atualId);
    if(atual){pedidoAtual=pedido(atual);return [atual,...all.filter(i=>id(i)!==atualId&&pedido(i)===pedidoAtual),...all.filter(i=>pedido(i)!==pedidoAtual)];}
    const mesmo=all.filter(i=>pedido(i)===pedidoAtual);
    const f=mesmo.length?[...mesmo,...all.filter(i=>pedido(i)!==pedidoAtual)]:all;
    atualId=f[0]?id(f[0]):'';pedidoAtual=f[0]?pedido(f[0]):'';return f;
  }
  function render(){
    if(!vivo())return;
    body.replaceChildren();
    const f=fila(),i=f[0], ativos=rows.filter(x=>!x.finalizado_em);
    const resumo=el('div',null,'acougue-resumo');
    resumo.append(card('Pendentes',String(f.length)),card('Preparados',String(ativos.filter(x=>x.situacao_separacao==='SEPARADO').length)),card('Faltas / divergências',String(ativos.filter(x=>x.situacao_separacao==='DIVERGENCIA').length)));
    body.append(resumo);
    const revisao=ativos.filter(x=>x.situacao_separacao==='REVISAR');
    if(revisao.length)body.append(el('p',revisao.length+' item(ns) em revisão de origem. Consulte a gestão antes de preparar.','acougue-alerta'));
    if(!i){const c=el('section',null,'painel');c.append(el('h2',valido?'Nenhum preparo pendente':'Fila indisponível'),el('p','Somente designações reais de açougue atribuídas ao usuário aparecem aqui.'));body.append(c);}
    else{
      aoMudarDesignacao?.(i.iniciado_coletor_em?i.designacao_id:'');
      const layout=el('div',null,'acougue-layout'), main=el('article',null,'painel acougue-atual'), aside=el('aside',null,'painel acougue-lateral');
      const mesmos=ativos.filter(x=>pedido(x)===pedido(i));
      const cab=el('div',null,'acougue-cabecalho');
      cab.append(el('span','PREPARO ATUAL'),el('span','Pedido #'+i.pedido_id+' · '+(mesmos.filter(x=>x.concluido_em).length+1)+' de '+mesmos.length));
      main.append(cab);
      const produto=el('div',null,'acougue-produto');
      produto.append(el('h1',i.descricao),el('p','SKU '+(i.sku||'—')+' · EAN '+(i.ean||'—'),'acougue-codigo'));
      const quantidade=el('div',null,'acougue-peso');
      quantidade.append(el('strong',Number(i.quantidade_designada).toLocaleString('pt-BR',{minimumFractionDigits:i.unidade_designada==='KG'?3:0,maximumFractionDigits:3})),el('span',i.unidade_designada==='KG'?'kg':i.unidade_designada));
      produto.append(quantidade);
      const unidades=referenciaUnidadesPeso(i);if(unidades)produto.append(el('p',textoReferenciaUnidadesPeso(i)));
      const v=valoresAcougue(i), precos=el('div',null,'acougue-precos');
      precos.append(card(i.unidade_designada==='KG'?'Valor do kg':'Valor unitário',moeda(v.unit)),card('Valor da porção'+(v.estimada?' (estimado)':''),moeda(v.porcao)));produto.append(precos);
      const obs=el('div',null,'acougue-obs');obs.append(el('small','OBSERVAÇÃO DE PREPARO'),el('p',i.observacao||'Sem observação informada.'));produto.append(obs);
      const meta=el('div',null,'acougue-meta');
      meta.append(card('Pedido','#'+i.pedido_id),card('Rota',i.rota||'—'),card('Loja',i.loja||'—'),card('Designação','#'+i.designacao_id));
      produto.append(meta);main.append(produto);
      const a=el('div',null,'acougue-acoes');
      a.append(bot('Indisponível',()=>indisponivel(i),'acougue-falta'),bot('Preparado',()=>confirmar(i),'acougue-ok'));main.append(a);
      if(!valido)main.append(el('p','Atualize a fila antes de confirmar.','acougue-alerta'));
      const cabFila=el('div',null,'acougue-lateral-topo');
      cabFila.append(el('h2','Próximos preparos'),el('p',Math.max(0,f.length-1)+' na fila · '+mesmos.filter(x=>x.concluido_em).length+' de '+mesmos.length+' itens do pedido registrados.'));
      const lista=el('div',null,'acougue-lista');
      for(const [pos,x] of f.slice(1).entries()){
        const n=el('div',null,'acougue-fila'), texto=el('div');
        texto.append(el('strong',x.descricao),el('p','Pedido #'+x.pedido_id+' · '+(x.rota||'—')));
        if(x.observacao)texto.append(el('p',x.observacao));
        n.append(el('span',String(pos+2).padStart(2,'0'),'acougue-num'),texto,el('span',peso(x.quantidade_designada,x.unidade_designada),'acougue-fila-peso'));lista.append(n);
      }
      if(f.length===1)lista.append(el('p','Nenhum outro preparo na fila.','nota'));
      aside.append(cabFila,lista,el('div','Por pedido · ordem alfabética dos produtos','acougue-lateral-rodape'));
      layout.append(main,aside);body.append(layout);
    }
    const comSug=ativos.filter(x=>x.sugestao_sku&&x.concluido_em);
    if(comSug.length){const n=el('section',null,'painel acougue-sugestoes');n.append(el('h2','Sugestões registradas'),el('p','Alternativas vinculadas ao item em falta. A confirmação independente de preparo da alternativa ainda não está habilitada.','nota'));for(const x of comSug)n.append(el('p','Pedido #'+x.pedido_id+' · '+x.sugestao_descricao+' · SKU '+x.sugestao_sku+' · EAN '+(x.sugestao_ean||'—')+' · '+(x.motivo_divergencia||'')));body.append(n);}
    const grupos=new Map();for(const x of ativos){if(!grupos.has(x.designacao_id))grupos.set(x.designacao_id,[]);grupos.get(x.designacao_id).push(x);}
    for(const [d,g] of grupos)if(g.every(x=>['SEPARADO','DIVERGENCIA'].includes(x.situacao_separacao))&&!g.some(x=>x.sugestao_sku)){body.append(bot('Finalizar designação #'+d,()=>finalizar(d),'sec'));}
  }
  function dialog(titulo){
    if(modal)modal.close();
    const d=el('dialog',null,'acougue-dialog');d.append(el('h2',titulo));root.append(d);modal=d;
    d.addEventListener('close',()=>{if(modal===d)modal=null;d.remove();});d.showModal();return d;
  }
  function label(t,input){const n=el('label',t);n.append(input);return n;}
  function confirmar(i){
    if(!valido||busy)return;
    const d=dialog('Confirmar preparo'), q=el('input');q.type='text';q.inputMode='decimal';q.value=String(i.quantidade_designada).replace('.',',');
    d.append(el('p',i.descricao+' · Pedido #'+i.pedido_id),label('Peso / quantidade efetivamente preparada ('+i.unidade_designada+')',q));
    const aviso=el('p','','acougue-alerta');
    d.append(aviso,bot('Confirmar',()=>{const n=Number(q.value.trim().replace(',','.'));if(!q.value.trim()||!Number.isFinite(n)||n<Number(i.quantidade_designada)||(i.unidade_designada==='UN'&&n!==Number(i.quantidade_designada))||!/^\d+(?:[.,]\d{1,3})?$/.test(q.value.trim())){aviso.textContent='Informe a quantidade integral ou peso maior. Para falta, use Indisponível.';return;}d.close();baixar(i,n,'','');},'acougue-ok'),bot('Voltar',()=>d.close()));
  }
  function indisponivel(i){
    if(!valido||busy)return;
    const d=dialog('Produto indisponível'), codigo=el('input'), obs=el('textarea'), result=el('div'), aviso=el('p','','acougue-alerta');
    codigo.placeholder='SKU ou EAN do produto sugerido';codigo.maxLength=64;obs.maxLength=260;obs.rows=3;
    let sugestao=null, buscando=false;
    d.append(el('p',i.descricao+' · '+peso(i.quantidade_designada,i.unidade_designada)+' · Pedido #'+i.pedido_id));
    const buscar=bot('Consultar catálogo',async()=>{
      if(buscando||!codigo.value.trim())return;
      buscando=true;sugestao=null;result.textContent='Consultando…';buscar.disabled=true;
      try{const r=await request('coletor_sugerir',{designacao_id:i.designacao_id,item_id:i.item_id,codigo:codigo.value.trim()});if(modal!==d)return;if(r.modo!=='SUGESTAO'||!r.produto?.sku){result.textContent='Produto não localizado ou não permitido.';return;}sugestao=r.produto;result.replaceChildren(el('strong',sugestao.descricao),el('p','SKU '+sugestao.sku+' · EAN '+(sugestao.ean||'—')));}
      catch{if(modal===d)result.textContent='Consulta indisponível. Confira a conexão.';}
      finally{buscando=false;buscar.disabled=false;}
    });
    codigo.addEventListener('input',()=>{sugestao=null;result.textContent='';});
    d.append(label('Sugestão (opcional)',codigo),buscar,result,label('Observação da sugestão / motivo da falta',obs),aviso);
    d.append(bot('Registrar indisponibilidade',()=>{if(buscando)return;if(codigo.value.trim()&&!sugestao){aviso.textContent='Consulte o produto ou limpe o código para registrar sem sugestão.';return;}const s=sugestao?.sku||'';d.close();baixar(i,0,obs.value.trim()||'Indisponível no açougue',s);},'acougue-falta'),bot('Voltar',()=>d.close()));
  }
  async function baixar(i,quantidade,motivo,sugestao){
    if(!vivo()||busy||!valido)return;
    bloquear(true);valido=false;
    status.textContent='Registrando preparo…';
    try{
      if(!await ler())return;
      const x=rows.find(r=>id(r)===id(i));
      if(!x||!pendente(x)||String(x.revisao_execucao)!==String(i.revisao_execucao)||String(x.revisao_conferencia)!==String(i.revisao_conferencia))throw Error('Item alterado. Confira a fila atualizada.');
      if(!x.iniciado_coletor_em){const a=await request('coletor_abrir',{designacao_id:x.designacao_id});if(a.modo!=='ABERTURA'||a.designacao_id!==x.designacao_id)throw Error('Abertura não confirmada.');}
      const r=await request('coletor_baixar',{designacao_id:x.designacao_id,item_id:x.item_id,quantidade,motivo,sugestao});
      if(r.modo!=='EXECUCAO'||r.item_id!==x.item_id||r.designacao_id!==x.designacao_id)throw Error('Registro não confirmado.');
      atualId='';valido=false;
      if(await ler()){render();status.textContent=r.local?'Registro salvo no equipamento, aguardando sincronização.':'Registro confirmado no portal.';}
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
    function desenhar(){lista.replaceChildren();for(const x of rows.filter(i=>i.concluido_em&&new Date(i.concluido_em).toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})===data.value)){lista.append(el('p',x.descricao+' · Pedido #'+x.pedido_id+' · '+peso(x.quantidade_separada,x.unidade_designada)+' · '+new Date(x.concluido_em).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo'})));}if(!lista.childNodes.length)lista.append(el('p','Nenhum registro nesta data.'));}
    data.onchange=desenhar;d.append(label('Data',data),lista,bot('Fechar',()=>d.close()));desenhar();
  }
  receberAtualizacao?.(r=>{if(vivo()&&!busy&&!modal){rows=r.filter(carne);valido=true;render();}});
  carregar();timer=setInterval(()=>{if(document.visibilityState==='visible'&&navigator.onLine)carregar(true);},20000);
  return ()=>{encerrado=true;clearInterval(timer);modal?.close();root.remove();};
}
