import { gerarMapasProducao } from './mapas-producao.mjs?v=v6.0.16';

// Interface provisória de homologação: nenhuma tarefa é enviada ao coletor.
export function abrirDepartamentosProducao({validarServidor,atual,onClose,host,abaInicial='departamentos'}){
 const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const bot=(txt,fn,cls='sec')=>{const b=el('button',txt,cls);b.type='button';b.addEventListener('click',fn);return b;};
 const data=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)?s.split('-').reverse().join('/'):'—';
 const qtd=(q,un)=>Number(q).toLocaleString('pt-BR',{maximumFractionDigits:3})+' '+un;
 const situacao=s=>({PENDENTE:'Pendente',DESIGNADO:'Designado (teste)',EM_SEPARACAO:'Em separação',SEPARADO:'Separado',DIVERGENCIA:'Divergência',REVISAR:'Revisar origem',NAO_ELEGIVEL:'Não elegível'})[s]||s;
 const dlg=el('div',undefined,'producao-pagina-v615');dlg.id='departamentosProducaoV1';dlg.setAttribute('aria-labelledby','departamentosProducaoTitulo');
 const title=el('h2','Produção por departamento');title.id='departamentosProducaoTitulo';
 const aviso=el('p','Homologação: designações e execução manual de teste. Nada será enviado ao coletor.','nota');
 let abaAtual=abaInicial,dados=null,ocupado=false,encerrado=false,geracao=0,controller=null,selecionados=new Set(),pedidosSelecionados=new Set(),mapaAtual=null,pendente=null,limparImpressaoAtiva=null;
 const nav=el('div',undefined,'producao-acoes-v615');nav.append(bot('Atualizar dados',()=>carregar()));
 const filtros=el('div',undefined,'producao-filtros-v615'),fs={};
 function dataPrevisaoHoje(agora=new Date()){
  const partes=Object.fromEntries(new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(agora).map(p=>[p.type,p.value]));
  return partes.year+'-'+partes.month+'-'+partes.day;
 }
 function iniciarPrevisaoHoje(){const hoje=dataPrevisaoHoje();fs.inicio.value=hoje;fs.fim.value=hoje;}

 function options(f,values,empty='Todos'){const old=f.value;const op=(v,t)=>{const o=el('option',t);o.value=v;return o;};f.replaceChildren(op('',empty),...values.map(([v,t])=>op(v,t)));if([...f.options].some(o=>o.value===old))f.value=old;}
 function campo(k,t,type,values=[]){const l=el('label',t);const f=el(type==='select'?'select':'input');if(type==='select')options(f,values);else{f.type=type;f.maxLength=120;}l.append(f);filtros.append(l);fs[k]=f;f.addEventListener(type==='search'?'input':'change',()=>{selecionados.clear();pendente=null;limparMapa();render();});return f;}
 campo('loja','Loja','select');campo('rota','Rota / Retirada','select');campo('depto','Departamento','select');
 const sit=campo('situacao','Situação do item','select',[['PENDENTE','Pendentes'],['DESIGNADO','Designados'],['EM_SEPARACAO','Em separação'],['SEPARADO','Separados'],['DIVERGENCIA','Com divergência'],['REVISAR','Revisar origem'],['NAO_ELEGIVEL','Não elegíveis']]);sit.value='PENDENTE';
 campo('separador','Separador','select');campo('inicio','Previsão inicial','date');campo('fim','Previsão final','date');iniciarPrevisaoHoje();campo('busca','Pedido, SKU ou produto','search');
 const pedidosBox=el('details',undefined,'producao-pedidos-multi');const pedidosResumo=el('summary','Pedidos: todos');const pedidosCorpo=el('div',undefined,'producao-pedidos-corpo');
 const pedidosBuscaLabel=el('label','Buscar na lista de pedidos');const pedidosBusca=el('input');pedidosBusca.type='search';pedidosBusca.placeholder='Número do pedido, loja ou rota';pedidosBusca.maxLength=120;pedidosBuscaLabel.append(pedidosBusca);
 const pedidosAcoes=el('div',undefined,'producao-acoes-v615');const pedidosMarcar=bot('Marcar pedidos da lista',()=>{for(const p of opcoesPedidos())pedidosSelecionados.add(p.chave);alterarPedidos();});
 const pedidosLimpar=bot('Limpar seleção de pedidos',()=>{pedidosSelecionados.clear();alterarPedidos();});
 const pedidosStatus=el('p','', 'nota');pedidosStatus.setAttribute('role','status');const pedidosLista=el('div',undefined,'producao-pedidos-lista');pedidosLista.setAttribute('role','group');pedidosLista.setAttribute('aria-label','Seleção múltipla de pedidos');
 pedidosAcoes.append(pedidosMarcar,pedidosLimpar);pedidosCorpo.append(el('p','Marque quantos pedidos desejar. Sem marcações, todos os pedidos serão considerados. Os demais filtros continuam valendo.','nota'),pedidosBuscaLabel,pedidosAcoes,pedidosStatus,pedidosLista);pedidosBox.append(pedidosResumo,pedidosCorpo);
 pedidosBusca.addEventListener('input',renderPedidos);
 const limpar=bot('Limpar filtros',()=>{for(const f of Object.values(fs))f.value='';iniciarPrevisaoHoje();sit.value='PENDENTE';pedidosSelecionados.clear();pedidosBusca.value='';selecionados.clear();pendente=null;limparMapa();renderPedidos();render();});
 const info=el('p');info.setAttribute('role','status');info.setAttribute('aria-live','polite');
 const indicadores=el('div',undefined,'indicadores kpis-dev'),lista=el('section',undefined,'painel secao-original-dev producao-bloco-v615');
 const design=el('section',undefined,'painel secao-original-dev producao-bloco-v615');design.append(el('h3','Designação de separação'));
 const lsep=el('label','Colaborador de teste');const sep=el('select');sep.id='producaoColaboradorDesignacao';const contextoSep=el('p','Selecione os itens para identificar os colaboradores autorizados.','nota');contextoSep.id='producaoContextoDesignacao';sep.setAttribute('aria-describedby',contextoSep.id);lsep.append(sep);sep.addEventListener('change',()=>{pendente=null;estadoBotoes();});design.append(lsep,contextoSep);
 const selecao=el('p','Nenhum item selecionado.','nota');const marc=bot('Marcar pendentes visíveis',()=>{for(const i of visiveis())if(i.situacao_separacao==='PENDENTE')selecionados.add(i.item_id);pendente=null;render();});
 const desmarc=bot('Limpar seleção',()=>{selecionados.clear();pendente=null;render();});const salvar=bot('Salvar designação de teste',()=>designar(),'');
 design.append(selecao,marc,desmarc,salvar,el('p','Selecione itens pendentes da mesma loja, rota/retirada e departamento. Os filtros são opcionais quando a seleção identifica esses dados.','nota'));
 const hist=el('section',undefined,'painel secao-original-dev producao-bloco-v615');hist.append(el('h3','Designações de teste'));const execRows=el('div',undefined,'producao-execucao-v617');const histRows=el('div');hist.append(el('p','Acompanhe a execução pelo coletor ou registre manualmente em homologação. Use apenas pedidos fictícios.','nota'),execRows,el('h3','Histórico de designações (sem aplicar filtros)'),histRows);
 const mapa=el('section',undefined,'painel secao-original-dev producao-bloco-v615 producao-mapa-v615');mapa.append(el('h3','Mapas de produção'));
 const tipo=el('select');options(tipo,[['consolidado','Completo'],['analitico','Detalhado'],['mapaPorProduto','Produção']],'Selecione o modelo');tipo.value='mapaPorProduto';const varianteMapa=el('select');options(varianteMapa,[['sugestao','Açougue / Perecíveis — Tem? e Sugestão'],['unidades','Hortfrutti — Unidades e Separador']]);varianteMapa.value='sugestao';const varianteLabel=el('label','Formato do mapa Completo');varianteLabel.append(varianteMapa);varianteLabel.hidden=true;const descricaoModelo=el('p','', 'nota');const descricoesModelos={consolidado:'Volume total por produto dentro de cada departamento.',analitico:'Item por item, organizado por pedido e produto.',mapaPorProduto:'Departamento → produto → pedido, com total por produto e quantidades de cada compra.'};function atualizarModelo(){varianteLabel.hidden=tipo.value!=='consolidado';descricaoModelo.textContent=descricoesModelos[tipo.value]||'Selecione o modelo de mapa.';}tipo.addEventListener('change',()=>{atualizarModelo();limparMapa();});varianteMapa.addEventListener('change',limparMapa);atualizarModelo();
 const gerar=bot('Gerar mapa dos itens filtrados',()=>gerarMapa(),'');const imprimir=bot('Imprimir mapa',()=>imprimirMapa());imprimir.disabled=true;const rel=el('div');const tipoLabel=el('label','Modelo do mapa');tipoLabel.append(tipo);mapa.append(tipoLabel,descricaoModelo,varianteLabel,gerar,imprimir,rel);
 const relatorio=el('section',undefined,'painel secao-original-dev producao-bloco-v615');const relatorioConteudo=el('div');const imprimirRelatorio=bot('Imprimir relatório',()=>imprimirConferenciaNaPagina(relatorioConteudo));relatorio.append(el('h3','Relatório de conferência'),el('p','Somente itens com execução concluída, inclusive divergências. A coluna Sugestão exibe o substituto registrado pelo coletor, quando informado.','nota'),imprimirRelatorio,relatorioConteudo);
 const filtroCard=el('div',undefined,'painel secao-original-dev producao-filtros-card-v615');filtroCard.append(filtros,pedidosBox,limpar);dlg.append(title,aviso,nav,info,filtroCard,indicadores,design,lista,hist,mapa,relatorio);host.replaceChildren(dlg);
 function mostrarAba(aba){if(ocupado||encerrado)return false;abaAtual=aba;const separacao=aba==='departamentos',mapas=aba==='mapas',rel=aba==='relatorio';title.textContent=separacao?'Separação por departamento':mapas?'Mapas de produção':rel?'Relatório de produção por separador':'Designações de separação';filtroCard.hidden=false;indicadores.hidden=!separacao&&!mapas;design.hidden=!separacao;lista.hidden=!separacao;hist.hidden=aba!=='designacoes';mapa.hidden=!mapas;relatorio.hidden=!rel;fs.situacao.closest('label').hidden=rel||aba==='designacoes';if(rel)renderRelatorio();return true;}
 function encerrar(){if(encerrado)return;encerrado=true;limparImpressaoAtiva?.();geracao++;controller?.abort();dados=null;pendente=null;selecionados.clear();pedidosSelecionados.clear();pedidosLista.replaceChildren();rel.replaceChildren();lista.replaceChildren();histRows.replaceChildren();execRows.replaceChildren();relatorioConteudo.replaceChildren();dlg.remove();onClose?.();}
 const vivo=g=>!encerrado&&atual()&&g===geracao;
 function mensagem(t,erro=false){info.textContent=t;info.classList.toggle('erro',erro);}
 function limparMapa(){mapaAtual=null;rel.replaceChildren();imprimir.disabled=true;}
 function chavePedido(i){return JSON.stringify([i.loja_id,i.pedido_id]);}
 function catalogoPedidos(itens){
  const mapa=new Map();
  for(const i of itens){const chave=chavePedido(i);if(!mapa.has(chave))mapa.set(chave,{chave,pedido:i.pedido_id,loja:i.loja,rota:i.rota});}
  return [...mapa.values()].sort((a,b)=>String(a.pedido).localeCompare(String(b.pedido),'pt-BR',{numeric:true})||String(a.loja).localeCompare(String(b.loja),'pt-BR'));
 }
 function opcoesPedidos(){
  const busca=pedidosBusca.value.trim().toLocaleLowerCase('pt-BR');
  return catalogoPedidos(dados?.itens||[]).filter(p=>!busca||[p.pedido,p.loja,p.rota].some(v=>String(v??'').toLocaleLowerCase('pt-BR').includes(busca)));
 }
 function atualizarResumoPedidos(){
  const n=pedidosSelecionados.size,disponiveis=new Set(catalogoPedidos(dados?.itens||[]).map(p=>p.chave)),ausentes=[...pedidosSelecionados].filter(k=>!disponiveis.has(k)).length;
  pedidosResumo.textContent=n?'Pedidos: '+n+' selecionado(s)':'Pedidos: todos';
  pedidosStatus.textContent=n?n+' pedido(s) marcado(s).'+(ausentes?' '+ausentes+' não consta(m) na consulta atual; limpe a seleção se necessário.':''):'Todos os pedidos estão incluídos.';
  pedidosBusca.disabled=ocupado||!dados;
  pedidosMarcar.disabled=ocupado||!dados||!opcoesPedidos().some(p=>!pedidosSelecionados.has(p.chave));
  pedidosLimpar.disabled=ocupado||!n;
 }
 function renderPedidos(){
  const opcoes=opcoesPedidos();pedidosLista.replaceChildren();
  if(!opcoes.length)pedidosLista.append(el('p',dados?'Nenhum pedido encontrado na lista.':'Aguardando consulta de pedidos.','nota'));
  for(const p of opcoes){
   const l=el('label',undefined,'producao-pedido-opcao'),cb=el('input');cb.type='checkbox';cb.value=p.chave;cb.checked=pedidosSelecionados.has(p.chave);cb.disabled=ocupado;
   const texto=el('span');texto.append(el('strong',String(p.pedido)),el('small',[p.loja,p.rota].filter(Boolean).join(' · ')));
   cb.addEventListener('change',()=>{if(cb.checked)pedidosSelecionados.add(p.chave);else pedidosSelecionados.delete(p.chave);alterarPedidos(false);});l.append(cb,texto);pedidosLista.append(l);
  }
  atualizarResumoPedidos();
 }
 function alterarPedidos(reconstruir=true){
  selecionados.clear();pendente=null;limparMapa();if(reconstruir)renderPedidos();else atualizarResumoPedidos();render();
 }
 function visiveis(ignorarSituacao=false){if(!dados)return [];const f=Object.fromEntries(Object.entries(fs).map(([k,v])=>[k,v.value.trim()]));const busca=f.busca.toLocaleLowerCase('pt-BR');return dados.itens.filter(i=>(!pedidosSelecionados.size||pedidosSelecionados.has(chavePedido(i)))&&(!f.loja||i.loja_id===f.loja)&&(!f.rota||i.rota===f.rota)&&(!f.depto||i.departamento===f.depto)&&(ignorarSituacao||!f.situacao||i.situacao_separacao===f.situacao)&&(!f.separador||i.separador_id===f.separador)&&(!f.inicio||i.data_prevista>=f.inicio)&&(!f.fim||i.data_prevista<=f.fim)&&(!busca||[i.pedido_id,i.sku,i.descricao].some(x=>String(x??'').toLocaleLowerCase('pt-BR').includes(busca))));}
 function table(headers,rows){const w=el('div',undefined,'table-scroll');w.style.overflowX='auto';const t=el('table'),h=el('thead'),hr=el('tr'),b=el('tbody');for(const s of headers){const th=el('th',s);th.scope='col';hr.append(th);}h.append(hr);for(const row of rows){const tr=el('tr');for(const x of row){const td=el('td');if(x&&typeof x==='object')td.append(x);else td.textContent=x??'—';tr.append(td);}b.append(tr);}t.append(h,b);w.append(t);return w;}
 const dt=s=>s?new Date(s).toLocaleString('pt-BR'):'—';
 const designados=()=>visiveis(true).filter(i=>i.designacao_id);
 const qtdDesignada=i=>i.quantidade_designada==null?'—':qtd(i.quantidade_designada,i.unidade_designada);
 const qtdSeparada=i=>i.quantidade_separada==null?'Não registrado':qtd(i.quantidade_separada,i.unidade_designada);
 const fDiaConferencia=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
 const fHoraConferencia=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 function linhasConferencia(itens=designados()){return itens.filter(i=>['SEPARADO','DIVERGENCIA'].includes(i.situacao_separacao)&&i.quantidade_separada!=null&&i.quantidade_designada!=null&&i.concluido_em&&Number.isFinite(Date.parse(i.concluido_em)));}
 function gruposConferencia(linhas){
  const grupos=new Map();
  for(const i of linhas){
   const instante=new Date(i.concluido_em),dia=fDiaConferencia.format(instante),chave=JSON.stringify([i.separador_id||'',i.loja_id,i.rota||'',dia]);
   if(!grupos.has(chave))grupos.set(chave,{nome:i.separador||'Perfil indisponível',loja:i.loja||'',rota:i.rota||'—',dia,inicio:instante,fim:instante,itens:[]});
   const g=grupos.get(chave);g.itens.push(i);if(instante<g.inicio)g.inicio=instante;if(instante>g.fim)g.fim=instante;
  }
  const cmp=(a,b)=>String(a??'').localeCompare(String(b??''),'pt-BR',{numeric:true});
  return [...grupos.values()].sort((a,b)=>cmp(a.nome,b.nome)||cmp(a.loja,b.loja)||cmp(a.rota,b.rota)||a.inicio-b.inicio).map(g=>({...g,itens:g.itens.sort((a,b)=>cmp(a.pedido_id,b.pedido_id)||cmp(a.departamento,b.departamento)||cmp(a.sku,b.sku))}));
 }
 function montarConferencia(destino,linhas){
  const grupos=gruposConferencia(linhas);
  for(const g of grupos){
   const bloco=el('section',undefined,'producao-conferencia-grupo');
   const wrap=table(['Pedido','SKU','Produto','Departamento','Qtd. solicitada','Qtd. separada','Rota','Sugestão'],g.itens.map(i=>[i.pedido_id,i.sku,i.descricao||'—',i.departamento||'—',qtdDesignada(i),qtdSeparada(i),i.rota||'—',i.sugestao_sku?i.sugestao_sku+' — '+(i.sugestao_descricao||''):'']));
   wrap.classList.add('producao-conferencia-tabela');wrap.style.removeProperty('overflow-x');
   const t=wrap.querySelector('table');t.classList.add('producao-conferencia-grid');
   const colgroup=el('colgroup');for(const largura of [15,8,22,14,9,9,9,14]){const col=el('col');col.style.width=largura+'%';colgroup.append(col);}t.prepend(colgroup);
   const cab=el('tr'),th=el('th');th.colSpan=8;th.className='producao-conferencia-cabecalho';
   const h=el('div',undefined,'producao-conferencia-meta');const hora=fHoraConferencia.format(g.inicio),fim=fHoraConferencia.format(g.fim);
   h.append(el('h3','Conferência de separação'),el('p','Separador: '+g.nome),el('p','Rota: '+g.rota+' · '+g.loja),el('p','Data: '+g.dia+' · Horário: '+hora+(hora===fim?'':' a '+fim)));
   th.append(h);cab.append(th);t.tHead.prepend(cab);
   for(const [n,i] of g.itens.entries()){if(i.situacao_separacao==='DIVERGENCIA')t.tBodies[0].rows[n].cells[5].classList.add('producao-conferencia-divergencia');}
   bloco.append(wrap);destino.append(bloco);
  }
 }
 function renderRelatorio(){
  relatorioConteudo.replaceChildren();imprimirRelatorio.disabled=true;if(!dados)return;
  const linhas=linhasConferencia();
  if(!linhas.length){relatorioConteudo.append(el('p','Nenhum item com separação concluída nos filtros selecionados.','nota'));return;}
  montarConferencia(relatorioConteudo,linhas);imprimirRelatorio.disabled=ocupado;
 }
 function itensConferenciaDesignacao(id){
  return linhasConferencia((dados?.itens||[]).filter(i=>i.designacao_id===id));
 }
 function imprimirDesignacao(id){
  if(ocupado||encerrado||!atual()||!dados)return;
  const linhas=itensConferenciaDesignacao(id);if(!linhas.length){mensagem('Nenhum item concluído nesta designação.',true);return;}
  const conteudo=el('div');montarConferencia(conteudo,linhas);imprimirConferenciaNaPagina(conteudo);
 }
 function imprimirConferenciaNaPagina(conteudo,ehMapa=false){
  if(!conteudo||ocupado||encerrado||!atual()||!conteudo.querySelector(ehMapa?'.producao-mapa-grid':'.producao-conferencia-grid'))return;
  limparImpressaoAtiva?.();
  if(document.body.classList.contains('print53Ativo')){mensagem('Conclua a impressão em andamento antes de imprimir a conferência.',true);return;}
  const area=el('div');area.id='producaoConferenciaImpressao';area.setAttribute('aria-hidden','true');if(ehMapa){area.classList.add('producao-mapa-impressao');area.dataset.orientacao=conteudo.dataset.orientacao==='paisagem'?'paisagem':'retrato';}
  for(const filho of conteudo.children)area.append(filho.cloneNode(true));
  for(const e of area.querySelectorAll('.table-scroll')){e.style.removeProperty('overflow-x');e.style.removeProperty('overflow-y');e.style.removeProperty('overflow');}
  const limpar=()=>{window.removeEventListener('afterprint',limpar);area.remove();document.body.classList.remove('producaoConferenciaImprimindo');if(limparImpressaoAtiva===limpar)limparImpressaoAtiva=null;};
  limparImpressaoAtiva=limpar;document.body.append(area);document.body.classList.add('producaoConferenciaImprimindo');window.addEventListener('afterprint',limpar,{once:true});
  try{window.print();}catch(e){limpar();mensagem('Não foi possível abrir a impressão.',true);}
 }

 function renderExecucao(){
  const rows=designados();execRows.replaceChildren(el('h3','Execução por item'));
  if(!rows.length){execRows.append(el('p','Nenhum item designado nos filtros atuais.','nota'));return;}
  for(const i of rows){
   const card=el('div',undefined,'painel producao-exec-card-v617');card.append(el('strong',i.sku+' — '+i.descricao),el('p','Pedido '+i.pedido_id+' · '+i.loja+' · '+(i.rota||'—')+' · '+i.departamento),el('p','Separador: '+(i.separador||'—')+' · Designação '+i.designacao_id),el('p','Qtd. designada: '+qtdDesignada(i)+' · Situação: '+situacao(i.situacao_separacao)));
   if(i.iniciado_em)card.append(el('p','Início: '+dt(i.iniciado_em),'nota'));
   if(i.concluido_em)card.append(el('p','Conclusão: '+dt(i.concluido_em)+' · Separado: '+qtdSeparada(i)),el('p',i.motivo_divergencia?'Motivo: '+i.motivo_divergencia:'Sem divergência','nota'));
   if(i.situacao_separacao==='DESIGNADO'){const b=bot('Iniciar separação',()=>registrarExecucao(i,'iniciar_separacao'),'');b.disabled=ocupado;card.append(b);}
   else if(i.situacao_separacao==='EM_SEPARACAO'){
    const campos=el('div',undefined,'producao-exec-campos-v617'),lq=el('label','Quantidade efetivamente separada ('+i.unidade_designada+')'),q=el('input');q.type='text';q.inputMode=i.unidade_designada==='UN'?'numeric':'decimal';q.placeholder='Informe a quantidade';q.maxLength=15;q.disabled=ocupado;lq.append(q);
    const lm=el('label','Motivo (obrigatório se faltar quantidade)'),m=el('input');m.type='text';m.maxLength=300;m.disabled=ocupado;lm.append(m);
    const b=bot('Confirmar conclusão',()=>{const v=q.value.trim().replace(',','.');const max=Number(i.quantidade_designada);if(!/^\d{1,11}(\.\d{1,3})?$/.test(v)||Number(v)>max||(i.unidade_designada==='UN'&&!Number.isInteger(Number(v)))||(Number(v)!==max&&!m.value.trim())){mensagem('Informe quantidade válida (até a designada) e motivo se houver diferença.',true);q.focus();return;}if(window.confirm('Registrar '+qtd(v,i.unidade_designada)+' como quantidade efetivamente separada neste item fictício? A conclusão não poderá ser alterada nesta etapa.'))registrarExecucao(i,'concluir_separacao',{quantidade:v,motivo:m.value.trim()});},'');b.disabled=ocupado;campos.append(lq,lm,b);card.append(campos);
   }else if(i.situacao_separacao==='REVISAR')card.append(el('p','Execução bloqueada: confira a origem ou o acesso do separador.','nota'));
   execRows.append(card);
  }
 }
 async function registrarExecucao(i,op,extra={}){
  if(ocupado||!dados||!atual())return;const g=++geracao;travar(true);mensagem('Registrando execução…');let sucesso=false;
  try{const r=await request(op,{designacao_id:i.designacao_id,item_id:i.item_id,...extra},g);if(!r)return;if(r.modo!=='EXECUCAO'||r.designacao_id!==i.designacao_id||r.item_id!==i.item_id)throw Error('Resposta inválida');sucesso=true;}
  catch(e){if(vivo(g))mensagem('Registro não confirmado. Atualize os dados antes de tentar novamente.',true);}
  finally{if(vivo(g)){travar(false);if(sucesso){const carregou=await carregar();if(carregou&&!encerrado&&atual())mensagem('Execução de teste registrada. Nada enviado ao coletor.');}}}
 }
 function alvoDesignacao(){return visiveis().filter(i=>selecionados.has(i.item_id)&&i.situacao_separacao==='PENDENTE');}
 function contextoDesignacao(alvo){
  const grupos=new Map();
  for(const i of alvo){const k=JSON.stringify([i.loja_id,i.rota,i.departamento]);grupos.set(k,i);}
  if(grupos.size!==1)return null;
  const i=grupos.values().next().value;
  if(!i.loja_id||!i.rota||!i.departamento)return null;
  return {loja:i.loja_id,rotulo:i.loja,rota:i.rota,departamento:i.departamento};
 }
 function lojaParaColaboradores(alvo){
  if(alvo.length){const lojas=new Set(alvo.map(i=>i.loja_id));return lojas.size===1?[...lojas][0]:'';}
  if(fs.loja.value)return fs.loja.value;
  const lojas=new Set(visiveis().filter(i=>i.situacao_separacao==='PENDENTE').map(i=>i.loja_id));
  return lojas.size===1?[...lojas][0]:'';
 }
 function atualizarColaboradores(alvo){
  const loja=lojaParaColaboradores(alvo),ctx=contextoDesignacao(alvo);
  const pessoas=loja&&dados?dados.colaboradores.filter(c=>Array.isArray(c.lojas)&&c.lojas.includes(loja)):[];
  const texto=!loja?'Selecione uma loja ou itens da mesma loja':pessoas.length?'Selecione um colaborador':'Nenhum colaborador autorizado';
  const opcoes=pessoas.map(c=>[c.id,c.nome]);
  const assinatura=JSON.stringify([texto,opcoes]);
  if(sep.dataset.opcoes!==assinatura){options(sep,opcoes,texto);sep.dataset.opcoes=assinatura;}
  sep.disabled=ocupado||!pessoas.length;
  const rotulo=dados?.itens.find(i=>i.loja_id===loja)?.loja||loja;
  contextoSep.textContent=alvo.length&&!ctx?'Seleção incompatível: marque itens da mesma loja, rota/retirada e departamento.':!loja?'Selecione uma loja ou marque itens da mesma loja para carregar os colaboradores.':!pessoas.length?'Nenhum colaborador ativo autorizado para '+rotulo+'.':ctx?ctx.rotulo+' · '+ctx.rota+' · '+ctx.departamento+' · '+pessoas.length+' colaborador(es) disponível(is).':rotulo+' · '+pessoas.length+' colaborador(es) disponível(is).';
  return {ctx,pessoas};
 }
 function estadoBotoes(){const alvo=alvoDesignacao(),{ctx,pessoas}=atualizarColaboradores(alvo);selecao.textContent=alvo.length+' item(ns) selecionado(s) em '+new Set(alvo.map(i=>i.loja_id+':'+i.pedido_id)).size+' pedido(s).';salvar.disabled=ocupado||!ctx||!pessoas.some(c=>c.id===sep.value)||!alvo.length||alvo.length>1000;marc.disabled=ocupado||!visiveis().some(i=>i.situacao_separacao==='PENDENTE');desmarc.disabled=ocupado||!selecionados.size;imprimir.disabled=ocupado||!mapaAtual;imprimirRelatorio.disabled=ocupado||!dados||!linhasConferencia().length;}
 function travar(v){ocupado=v;for(const f of [...Object.values(fs),sep,tipo,varianteMapa])f.disabled=v;for(const b of dlg.querySelectorAll('button,input[type=checkbox],.producao-execucao-v617 input'))b.disabled=v||b.dataset.indisponivel==='true';estadoBotoes();atualizarResumoPedidos();}
 function render(){if(!dados||encerrado)return;const rows=visiveis();indicadores.replaceChildren();for(const [t,n] of [['Pedidos',new Set(rows.map(i=>i.loja_id+':'+i.pedido_id)).size],['Linhas de produtos',rows.length],['Pendentes',rows.filter(i=>i.situacao_separacao==='PENDENTE').length],['Designados',rows.filter(i=>i.situacao_separacao==='DESIGNADO').length]]){const b=el('div',undefined,'painel');b.append(el('span',t),el('strong',String(n)));indicadores.append(b);}

 const linhas=rows.map(i=>{const cb=el('input');cb.type='checkbox';cb.checked=selecionados.has(i.item_id);cb.dataset.indisponivel=String(i.situacao_separacao!=='PENDENTE');cb.disabled=ocupado||cb.dataset.indisponivel==='true';cb.setAttribute('aria-label','Selecionar SKU '+i.sku+' do pedido '+i.pedido_id);cb.addEventListener('change',()=>{if(cb.checked)selecionados.add(i.item_id);else selecionados.delete(i.item_id);pendente=null;estadoBotoes();});return [cb,i.pedido_id,i.loja,i.rota||'—',i.departamento||'Sem classificação',i.sku,i.descricao,qtd(i.qtd_origem,i.unidade),situacao(i.situacao_separacao),i.separador||'—'];});
 lista.replaceChildren(el('h3','Itens dos pedidos'),linhas.length?table(['','Pedido','Loja','Rota','Departamento','SKU','Descrição','Quantidade','Situação','Separador'],linhas):el('p','Nenhum item encontrado.'));
 histRows.replaceChildren(...(dados.designacoes.length?dados.designacoes.map(d=>{const b=el('div',undefined,'painel');b.append(el('p','Designação '+d.id+' · '+d.departamento+' · '+d.rota+' · '+(d.separador||'—')+' · '+d.itens+' item(ns) · '+(dados.itens.some(i=>i.designacao_id===d.id&&i.finalizado_em)?'FINALIZADA':d.situacao)));const concluidos=itensConferenciaDesignacao(d.id).length;const bPrint=bot('Imprimir conferência',()=>imprimirDesignacao(d.id));bPrint.dataset.indisponivel=String(!concluidos);bPrint.disabled=ocupado||!concluidos;bPrint.setAttribute('aria-label','Imprimir conferência da designação '+d.id);b.append(bPrint,el('p',concluidos?concluidos+' item(ns) concluído(s) disponível(is) para impressão.':'Impressão disponível após concluir pelo menos um item.','nota'));if(d.situacao==='RASCUNHO'){if(dados.itens.some(i=>i.designacao_id===d.id&&i.iniciado_em))b.append(el('p','Execução iniciada — cancelamento bloqueado.','nota'));else b.append(bot('Cancelar rascunho',()=>cancelar(d.id)));}return b;}):[el('p','Nenhuma designação registrada.','nota')]));renderExecucao();estadoBotoes();if(abaAtual==='relatorio')renderRelatorio();}
 async function request(op,d,g){const c=new AbortController();controller=c;const timer=setTimeout(()=>c.abort(),30000);try{const r=await validarServidor({op,dados:d},c.signal);if(!vivo(g))return null;if(r?.ok!==true||r.homologacao!==true)throw Error('Resposta não confirmada.');return r;}finally{clearTimeout(timer);if(controller===c)controller=null;}}
 async function carregar(){if(ocupado||encerrado||!atual())return;const g=++geracao;travar(true);mensagem('Consultando itens…');limparMapa();
 try{const r=await request('departamentos',{},g);if(!r)return;if(r.modo!=='DEPARTAMENTOS'||!Array.isArray(r.itens)||!Array.isArray(r.colaboradores)||!Array.isArray(r.designacoes)||typeof r.revisao!=='string')throw Error('Lista inválida.');dados=r;selecionados.clear();pendente=null;
 const unique=(k,label)=>[...new Map(r.itens.filter(i=>i[k]).map(i=>[i[k],label?i[label]:i[k]])).entries()].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR',{numeric:true}));
 options(fs.loja,unique('loja_id','loja'));options(fs.rota,unique('rota'));options(fs.depto,unique('departamento'));options(fs.separador,r.colaboradores.map(x=>[x.id,x.nome]));renderPedidos();render();mensagem('Consulta concluída.');return true;}catch(e){if(vivo(g)){dados=null;selecionados.clear();lista.replaceChildren();indicadores.replaceChildren();histRows.replaceChildren();execRows.replaceChildren();relatorioConteudo.replaceChildren();renderPedidos();mensagem('Não foi possível consultar os itens.',true);}}finally{if(vivo(g)){travar(false);render();}}}
 async function designar(){if(ocupado||!dados||!atual()||salvar.disabled)return;const alvo=alvoDesignacao(),ctx=contextoDesignacao(alvo),itens=alvo.map(i=>i.item_id).sort();if(!ctx||!itens.length||itens.length>1000||!dados.colaboradores.some(c=>c.id===sep.value&&Array.isArray(c.lojas)&&c.lojas.includes(ctx.loja)))return;
 const p={revisao:dados.revisao,separador:sep.value,loja:ctx.loja,rota:ctx.rota,departamento:ctx.departamento,itens};const chave=JSON.stringify(p);if(!pendente||pendente.chave!==chave)pendente={chave,id:crypto.randomUUID()};if(!window.confirm('Salvar '+itens.length+' item(ns) em uma designação fictícia? Não será enviado ao coletor.'))return;
 const g=++geracao;travar(true);mensagem('Salvando rascunho…');let sucesso=false;
 try{const r=await request('designar',{...p,chave:pendente.id},g);if(!r)return;if(r.modo!=='DESIGNACAO'||r.itens!==itens.length)throw Error('Resultado inválido.');sucesso=true;pendente=null;}catch(e){if(vivo(g))mensagem('Designação não confirmada. Atualize a lista para verificar antes de tentar novamente.',true);}finally{if(vivo(g)){travar(false);if(sucesso){selecionados.clear();const carregou=await carregar();if(carregou&&!encerrado&&atual())mensagem('Designação de teste salva. Nenhuma tarefa enviada ao coletor.');}}}}
 async function cancelar(id){if(ocupado||!atual()||!window.confirm('Cancelar este rascunho e liberar seus itens?'))return;const g=++geracao;travar(true);let sucesso=false;try{const r=await request('cancelar_designacao',{id},g);if(!r)return;if(r.modo!=='CANCELAMENTO'||r.id!==id||r.situacao!=='CANCELADA')throw Error('Cancelamento inválido.');sucesso=true;}catch(e){if(vivo(g))mensagem('Cancelamento não confirmado. Atualize a lista.',true);}finally{if(vivo(g)){travar(false);if(sucesso){const carregou=await carregar();if(carregou&&!encerrado&&atual())mensagem('Rascunho cancelado. Itens liberados.');}}}}
 function tabelaMapa(headers,rows,widths,cabecalho,inicios=[]){
  const wrap=table(headers,rows);wrap.classList.add('producao-mapa-tabela');wrap.style.removeProperty('overflow-x');
  const t=wrap.querySelector('table');t.classList.add('producao-mapa-grid');
  const cols=el('colgroup');for(const w of widths){const c=el('col');c.style.width=w+'%';cols.append(c);}t.prepend(cols);
  const tr=el('tr'),th=el('th');th.colSpan=headers.length;th.className='producao-mapa-cabecalho';for(const [tag,txt] of cabecalho)th.append(el(tag,txt));tr.append(th);t.tHead.prepend(tr);for(const n of inicios)t.tBodies[0].rows[n]?.classList.add('producao-mapa-inicio-grupo');return wrap;
 }
 function gerarMapa(){
  limparMapa();if(!dados||!tipo.value)return;
  try{
   if(fs.inicio.value&&fs.fim.value&&fs.inicio.value>fs.fim.value)throw Error('Confira o período.');
   const rows=visiveis().filter(i=>['PENDENTE','DESIGNADO','EM_SEPARACAO'].includes(i.situacao_separacao));if(!rows.length)throw Error('Nenhum item elegível nos filtros atuais.');
   const m=gerarMapasProducao(rows),modelo=tipo.value,variante=varianteMapa.value;
   const content=el('div',undefined,'producao-mapa-documento');content.dataset.orientacao=modelo==='consolidado'?'retrato':'paisagem';
   const labels=new Map(rows.map(i=>[i.loja_id,i.loja])),grupos=new Map();
   const cmp=(a,b)=>String(a??'').localeCompare(String(b??''),'pt-BR',{numeric:true,sensitivity:'base'});
   const nomes={consolidado:'COMPLETO',analitico:'DETALHADO',mapaPorProduto:'PRODUÇÃO'};
   for(const i of m[modelo]){
    // Detalhado: prioridade ao pedido, mesmo quando vários departamentos são filtrados.
    const k=JSON.stringify(modelo==='analitico'?[i.loja_id]:[i.loja_id,i.departamento]);
    if(!grupos.has(k))grupos.set(k,[]);grupos.get(k).push(i);
   }
   const periodo=(fs.inicio.value?data(fs.inicio.value):'Todas')+' até '+(fs.fim.value?data(fs.fim.value):'Todas'),gerado=new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
   for(const entries of grupos.values()){
    const g=entries[0],bloco=el('section',undefined,'producao-mapa-grupo');
    const departamento=modelo==='analitico'?(fs.depto.value||'Departamentos selecionados'):g.departamento;
    const base=[['h3','MAPA '+nomes[modelo]+' — '+departamento],['p',(labels.get(g.loja_id)||g.loja_id)+' · Previsão: '+periodo],['p','Rota: '+(fs.rota.value||'Todas as selecionadas')+' · Gerado: '+gerado+' · Homologação']];
    if(modelo==='analitico'){
     const ordenados=[...entries].sort((a,b)=>cmp(a.pedido_id,b.pedido_id)||cmp(a.descricao,b.descricao)||cmp(a.sku,b.sku)||cmp(a.departamento,b.departamento)||cmp(a.rota,b.rota));
     const inicios=[];for(let n=0;n<ordenados.length;n++)if(n===0||ordenados[n].pedido_id!==ordenados[n-1].pedido_id)inicios.push(n);
     const linhas=ordenados.map(i=>['',i.pedido_id,i.rota,i.sku,i.ean,i.descricao,i.departamento,qtd(i.quantidade,i.unidade),i.observacao]);
     bloco.append(tabelaMapa(['Feito?','Pedido','Rota','SKU','EAN','Produto','Departamento','Quantidade','Observação'],linhas,[5,12,8,6,10,23,13,10,13],base,inicios));
    }else{
     const t=m.totais.filter(x=>x.loja_id===g.loja_id&&x.departamento===g.departamento),total='Total: '+t.map(x=>qtd(x.quantidade,x.unidade)).join(' · ');
     if(modelo==='consolidado'){
      if(variante==='unidades'){
       const ordenados=[...entries].sort((a,b)=>(b.unidades??-1)-(a.unidades??-1)||cmp(a.descricao,b.descricao));
       bloco.append(tabelaMapa(['Tem?','Descrição','EAN','SKU','Quantidade','Unidades','Separador'],ordenados.map(i=>['',i.descricao,i.ean,i.sku,qtd(i.quantidade,i.unidade),i.unidades??'—',i.separadores.join(', ')]),[6,34,14,9,13,10,14],[...base,['p',total],['p','Unidades não informadas: —']]));
      }else bloco.append(tabelaMapa(['Tem?','Sugestão','Descrição','EAN','SKU','Quantidade'],entries.map(i=>['','',i.descricao,i.ean,i.sku,qtd(i.quantidade,i.unidade)]),[6,19,35,15,10,15],[...base,['p',total]]));
     }else{
      const linhas=[],inicios=[];for(const i of [...entries].sort((a,b)=>cmp(a.descricao,b.descricao)||cmp(a.sku,b.sku)||cmp(a.unidade,b.unidade))){
       const pedidos=[...i.pedidos].sort((a,b)=>cmp(a.pedido_id,b.pedido_id)||cmp(a.rota,b.rota));inicios.push(linhas.length);
       for(const [n,p] of pedidos.entries())linhas.push(['',i.sku,i.ean,i.descricao,n===0?qtd(i.quantidade,i.unidade):'',p.pedido_id,p.rota,qtd(p.quantidade,i.unidade),p.unidades??'—',p.observacao]);
      }
      bloco.append(tabelaMapa(['Feito?','SKU','EAN','Produto','Total produto','Pedido','Rota','Qtd. pedido','Unidades','Observação'],linhas,[5,6,9,21,10,12,8,10,7,12],[...base,['p',total]],inicios));
     }
    }
    content.append(bloco);
   }
   rel.append(content);mapaAtual=content;imprimir.disabled=false;mensagem('Mapa gerado com '+m.analitico.length+' linha(s).');
  }catch(e){mensagem(e instanceof Error?e.message:'Mapa não gerado.',true);}
 }
 function imprimirMapa(){if(mapaAtual)imprimirConferenciaNaPagina(mapaAtual,true);}
 mostrarAba(abaInicial);encerrar.mostrarAba=mostrarAba;encerrar.podeNavegar=()=>!ocupado;carregar();return encerrar;
}
