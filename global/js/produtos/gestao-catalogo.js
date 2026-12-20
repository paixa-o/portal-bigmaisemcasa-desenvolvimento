'use strict';
/** Cadastro de produtos do DEV: nenhuma composição altera pedidos ou itens faturados.
 * Seleção de produtos com marca existe apenas na memória até a janela ser fechada. */
function portalCriarGestaoProdutos({post,contexto,podeAcessar,ocupado}) {
  let dialog,corpo,aviso,aba='consulta',cesta=null,itens=[],marcas=new Map(),csv=[],executando=false,abertura=0;
  const $=s=>dialog?.querySelector(s);
  const el=(tag,text,classe)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(classe)n.className=classe;return n;};
  const rpc=async(nome,dados)=>{
    try{return (await post('/rest/v1/rpc/'+nome,dados,true)).data;}
    catch(e){
      if(e?.status===400||/HTTP 400/i.test(e?.message||'')){
        if(/consultar_catalogo|catalogo_filtros/.test(nome))
          throw Error('A consulta foi rejeitada: confira o termo, departamento e unidade selecionados.');
        if(/cestas_gravar/.test(nome))
          throw Error('A composição foi rejeitada: confira descrição, quantidades, pesos e versão da cesta.');
        throw Error('Os dados enviados foram rejeitados pelo banco experimental. Confira os campos antes de tentar novamente.');
      }
      throw e;
    }
  };
  const podeLer=()=>podeAcessar()&&['admin','atendimento'].includes(contexto()?.perfil)&&contexto()?.acoes?.includes('consultar');
  const podeEditar=()=>podeLer()&&contexto()?.perfil==='admin';
  const msg=(s,erro=false)=>{if(aviso){aviso.textContent=s;aviso.dataset.erro=String(erro);}};
  const trim=x=>String(x??'').trim();
  const kg=x=>Number(trim(x).replace(',','.'));
  const pt=x=>Number(x||0).toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3});
  const escapar=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function executar(fn) {
    if(executando||ocupado()||!podeLer())return;
    executando=true;dialog.classList.add('prod-ocupado');
    try{await fn();}catch(e){msg(e.message||'Não foi possível concluir. Reconsulte antes de repetir.',true);}
    finally{executando=false;dialog.classList.remove('prod-ocupado');}
  }
  // Produtos é uma página interna do portal, como Agenda, Produção e Colaboradores.
  // Somente a área de conteúdo é criada sob demanda; nunca abrimos um modal.
  function prepararPainel() {
    dialog=document.getElementById('gestaoProdutosDialog');
    if(!dialog)throw Error('Área de Produtos não encontrada no portal.');
    dialog.setAttribute('aria-labelledby','prodTitulo');
    dialog.innerHTML='<div class="prod-topo"><div><h2 id="prodTitulo">Produtos</h2><p class="nota">Consulta e gestão do cadastro de produtos e composições de cestas.</p></div><button type="button" id="prodAjuda" class="sec">Ajuda desta página</button></div><nav class="prod-abas" aria-label="Cadastro de produtos"><button class="sec" type="button" data-prod-aba="consulta">Consultar</button><button class="sec" type="button" data-prod-aba="novo">Cadastrar / importar</button><button class="sec" type="button" data-prod-aba="cestas">Cestas e etiquetas</button></nav><div id="prodCorpo"></div><p id="prodAviso" class="prod-mensagem" role="status" aria-live="polite"></p>';
    corpo=$('#prodCorpo');aviso=$('#prodAviso');
    $('#prodAjuda').onclick=()=>document.dispatchEvent(new CustomEvent('portal-ajuda-contextual',{detail:{pagina:'produtos'}}));
    dialog.querySelectorAll('[data-prod-aba]').forEach(b=>b.onclick=()=>selecionar(b.dataset.prodAba));
  }
  function selecionar(tipo) {
    if(!podeLer())return;if(tipo==='novo'&&!podeEditar())tipo='consulta';
    aba=tipo;msg('');corpo.replaceChildren();
    dialog.querySelectorAll('[data-prod-aba]').forEach(b=>{b.hidden=b.dataset.prodAba==='novo'&&!podeEditar();b.setAttribute('aria-pressed',String(b.dataset.prodAba===tipo));});
    if(tipo==='consulta')consulta();
    if(tipo==='novo')cadastro();
    if(tipo==='cestas')composicoes();
  }
  function consulta() {
    // Filtros obtidos do banco real. A API retorna somente uma página em ordem alfabética.
    corpo.innerHTML='<form id="prodConsultaForm" class="prod-filtros prod-consulta-filtros"><label>Pesquisar por<select id="prodFiltro"><option value="TODOS">Nome, SKU ou EAN</option><option value="DESCRICAO">Nome / descrição</option><option value="SKU">SKU</option><option value="EAN">EAN</option></select></label><label class="prod-largo">Buscar<input id="prodBusca" maxlength="160" placeholder="Digite o nome ou código do produto" autocomplete="off"></label><label>Departamento<select id="prodDepartamento"><option value="">Todos os departamentos</option></select></label><label>Unidade<select id="prodUnidade"><option value="">Todas as unidades</option></select></label><button type="submit">Consultar</button><button type="button" id="prodLimpar" class="sec">Limpar</button></form><p id="prodResumo" class="nota">Consultando produtos em ordem alfabética…</p><div id="prodResultado" class="prod-tabela tableWrap"></div><div class="prod-rodape"><button class="sec" id="prodProximo" disabled type="button">Próxima página</button></div>';
    const form=$('#prodConsultaForm'),resumo=$('#prodResumo'),resultado=$('#prodResultado'),proximo=$('#prodProximo');
    let filtros={modo:'TODOS',busca:'',departamento:'',unidade:''},cursor=null,sequencia=0;
    async function carregar(avancar=false) {
      const termo=trim(filtros.busca);
      if(filtros.modo!=='TODOS'&&!termo) {
        msg('Informe um nome, SKU ou EAN, ou selecione a busca por todos os campos.',true);
        return;
      }
      const seq=++sequencia,atual=abertura,alvoCursor=avancar?cursor:null;
      await executar(async()=>{
        msg('Consultando catálogo…');
        const r=await rpc('bigmais_exp_consultar_catalogo_v2',{
          p_modo:filtros.modo,p_busca:termo||null,
          p_departamento:filtros.departamento||null,p_unidade:filtros.unidade||null,
          p_limite:25,p_cursor_descricao:alvoCursor?.descricao||null,
          p_cursor_sku:alvoCursor?.sku||null,p_cursor_id:alvoCursor?.id||null
        });
        if(atual!==abertura||seq!==sequencia||aba!=='consulta'||!form.isConnected)return;
        if(!r||!Array.isArray(r.registros))throw Error('Não foi possível consultar o catálogo. Reabra a página e tente novamente.');
        cursor=r.proximoCursor||null;
        proximo.disabled=!cursor;
        resumo.textContent=r.total+' produto(s) encontrados · exibição alfabética · até 25 por página';
        const t=el('table'),h=t.createTHead().insertRow(),body=t.createTBody();
        for(const c of ['SKU','EAN','Descrição','Unidade','Departamento','Composição'])h.append(el('th',c));
        for(const item of r.registros) {
          const tr=body.insertRow();
          for(const c of ['sku','ean','descricao','unidade','departamento'])tr.insertCell().textContent=item[c]||'—';
          const td=tr.insertCell();
          if(/\b(cesta|kit|combo)\b/i.test(item.descricao||'')) {
            const b=el('button','Compor','sec');
            b.type='button';b.onclick=()=>executar(()=>carregarCesta(item.id));td.append(b);
          } else td.textContent='—';
        }
        if(!r.registros.length) {
          const tr=body.insertRow();const td=tr.insertCell();td.colSpan=6;td.textContent='Nenhum produto encontrado com esses filtros.';
        }
        resultado.replaceChildren(t);
        msg('');
      });
    }
    form.onsubmit=e=>{
      e.preventDefault();
      filtros={modo:$('#prodFiltro').value,busca:trim($('#prodBusca').value),
        departamento:$('#prodDepartamento').value,unidade:$('#prodUnidade').value};
      cursor=null;
      carregar();
    };
    $('#prodLimpar').onclick=()=>{
      form.reset();filtros={modo:'TODOS',busca:'',departamento:'',unidade:''};
      cursor=null;carregar();
    };
    proximo.onclick=()=>carregar(true);
    // Não envie modo SKU sem termo: a RPC rejeita essa combinação com HTTP 400.
    carregar().then(()=>executar(async()=>{
      const opcoes=await rpc('bigmais_exp_catalogo_filtros_v1',{});
      if(!form.isConnected||aba!=='consulta'||!opcoes||!Array.isArray(opcoes.departamentos)||!Array.isArray(opcoes.unidades))return;
      for(const [id,valores] of [['prodDepartamento',opcoes.departamentos],['prodUnidade',opcoes.unidades]]) {
        const select=$('#'+id);
        for(const nome of valores) {
          if(typeof nome!=='string'||!nome||nome.length>120)continue;
          select.add(new Option(nome,nome));
        }
      }
    }));
  }
  function validarProduto(p) {
    if(!/^[0-9a-z._-]{1,80}$/i.test(trim(p.sku))||trim(p.descricao).length<2||trim(p.descricao).length>240||
       trim(p.ean).length>80||trim(p.unidade).length>80||trim(p.departamento).length>120)
      throw Error('SKU ou dados do produto inválidos. Confira descrição, EAN, unidade e departamento.');
    return {sku:trim(p.sku),ean:trim(p.ean),descricao:trim(p.descricao),unidade:trim(p.unidade),departamento:trim(p.departamento)};
  }
  function lerCSV(s) {
    s=String(s||'').replace(/^\uFEFF/,'');
    const cab=s.split(/\r?\n/,1)[0]||'',sep=(cab.match(/;/g)||[]).length>=(cab.match(/,/g)||[]).length?';':',';
    const linhas=[];let linha=[],campo='',aspas=false;
    for(let i=0;i<s.length;i++){
      const c=s[i];
      if(c==='"'&&aspas&&s[i+1]==='"'){campo+='"';i++;continue;}
      if(c==='"'){aspas=!aspas;continue;}
      if(!aspas&&c===sep){linha.push(campo);campo='';continue;}
      if(!aspas&&(c==='\n'||c==='\r')){if(c==='\r'&&s[i+1]==='\n')i++;linha.push(campo);if(linha.some(x=>trim(x)))linhas.push(linha);linha=[];campo='';continue;}
      campo+=c;
    }
    if(aspas)throw Error('Há aspas não fechadas no CSV.');
    linha.push(campo);if(linha.some(x=>trim(x)))linhas.push(linha);
    const cols=['sku','ean','descricao','unidade','departamento'];
    if(JSON.stringify((linhas.shift()||[]).map(x=>trim(x).toLowerCase()))!==JSON.stringify(cols))
      throw Error('Cabeçalho requerido: sku;ean;descricao;unidade;departamento');
    if(linhas.length<1||linhas.length>100)throw Error('Importe de 1 a 100 produtos por lote.');
    const regs=linhas.map((x,i)=>{if(x.length!==5)throw Error('Número de colunas incorreto na linha '+(i+2));
      return validarProduto(Object.fromEntries(cols.map((c,j)=>[c,x[j]])));
    });
    if(new Set(regs.map(x=>x.sku)).size!==regs.length)throw Error('SKUs duplicados dentro do arquivo.');
    return regs;
  }
  function cadastro() {
    if(!podeEditar())return;
    corpo.innerHTML='<p class="nota">O modelo do banco não muda: SKU, EAN, descrição, unidade e departamento. Nenhum produto existente será sobrescrito. Todo lote é confirmado por inteiro ou rejeitado por inteiro.</p><h3>Cadastro individual</h3><form id="prodNovo" class="prod-filtros"><label>SKU *<input name="sku" required maxlength="80"></label><label>EAN<input name="ean" maxlength="80"></label><label class="prod-largo">Descrição *<input name="descricao" required maxlength="240"></label><label>Unidade<input name="unidade" maxlength="80"></label><label>Departamento<input name="departamento" maxlength="120"></label><button type="submit">Cadastrar produto</button></form><h3>Cadastro em lote</h3><p class="nota">CSV UTF-8: sku;ean;descricao;unidade;departamento. Máximo de 100 linhas por envio. Confira a prévia antes de confirmar.</p><div class="prod-filtros"><button type="button" class="sec" id="prodModelo">Modelo CSV vazio</button><label>Selecionar arquivo<input type="file" id="prodArquivo" accept=".csv,text/csv"></label></div><div class="prod-tabela tableWrap" id="prodPrevia"></div><div class="prod-rodape"><button type="button" id="prodImportar" disabled>Confirmar importação</button></div>';
    $('#prodNovo').onsubmit=e=>{e.preventDefault();let p;
      try{p=validarProduto(Object.fromEntries(new FormData(e.currentTarget).entries()));}catch(err){return msg(err.message,true);}
      if(!confirm('Cadastrar SKU '+p.sku+' no desenvolvimento?'))return;
      executar(async()=>{const r=await rpc('bigmais_exp_produtos_cadastrar_v1',{p_registros:[p]});
        if(r?.inseridos!==1)throw Error('Gravação não confirmada.');$('#prodNovo').reset();msg('Produto cadastrado no banco experimental.');});
    };
    $('#prodModelo').onclick=()=>{const u=URL.createObjectURL(new Blob(['\uFEFFsku;ean;descricao;unidade;departamento\r\n'],{type:'text/csv;charset=utf-8'}));
      const a=el('a');a.href=u;a.download='modelo-produtos.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
    $('#prodArquivo').onchange=async()=>{
      csv=[];$('#prodImportar').disabled=true;$('#prodPrevia').replaceChildren();const f=$('#prodArquivo').files?.[0];if(!f)return;
      try{if(f.size>250000)throw Error('Arquivo muito grande. Divida em lotes menores.');
        csv=lerCSV(await f.text());
        const t=el('table'),h=t.createTHead().insertRow(),b=t.createTBody();for(const c of ['SKU','EAN','Descrição','Unidade','Departamento'])h.append(el('th',c));
        for(const p of csv){const tr=b.insertRow();for(const c of ['sku','ean','descricao','unidade','departamento'])tr.insertCell().textContent=p[c];}
        $('#prodPrevia').append(t);$('#prodImportar').disabled=false;msg(csv.length+' registro(s) validados localmente, ainda não salvos.');
      }catch(err){msg(err.message,true);}
    };
    $('#prodImportar').onclick=()=>{if(!podeEditar()||!csv.length)return;
      if(!confirm('Cadastrar '+csv.length+' produtos no ambiente experimental?'))return;
      executar(async()=>{const n=csv.length,r=await rpc('bigmais_exp_produtos_cadastrar_v1',{p_registros:csv});
        if(r?.inseridos!==n)throw Error('Resultado diferente do lote enviado.');
        csv=[];$('#prodArquivo').value='';$('#prodPrevia').replaceChildren();$('#prodImportar').disabled=true;msg(n+' produto(s) cadastrados.');});
    };
  }
  async function carregarCesta(id) {
    const r=await rpc('bigmais_exp_cestas_consultar_v1',{p_produto_id:id});
    if(!r||!Array.isArray(r.itens))throw Error('Cesta indisponível.');
    cesta=r;itens=r.itens.map(x=>({...x}));marcas.clear();
    aba='cestas';dialog.querySelectorAll('[data-prod-aba]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.prodAba==='cestas')));composicoes();msg('Composição de '+r.descricao+' carregada. Versão '+r.versao+'.');
  }
  function validarItens() {
    if(!cesta||!itens.length||itens.length>100)throw Error('Selecione uma cesta com até 100 itens.');
    return itens.map((x,i)=>{
      const descricao=trim(x.descricao_generica),q=Number(x.quantidade),p=kg(x.peso_individual_kg),v=Number(x.volumes_por_unidade);
      if(descricao.length<2||descricao.length>160||!Number.isInteger(q)||q<1||q>1000||!Number.isFinite(p)||
        p<0||p>1000||Math.abs(p*1000-Math.round(p*1000))>.000001||!Number.isInteger(v)||v<1||v>100)
        throw Error('Revise a linha '+(i+1)+': descrição, quantidade, peso unitário (kg) e volumes.');
      return {descricao_generica:descricao,quantidade:q,peso_individual_kg:p,volumes_por_unidade:v};
    });
  }
  function totais() {
    return itens.length+' itens diferentes · '+itens.reduce((a,x)=>a+(Number(x.quantidade)||0)*(Number(x.volumes_por_unidade)||0),0)+' volumes · '+
      pt(itens.reduce((a,x)=>a+(Number(x.quantidade)||0)*(kg(x.peso_individual_kg)||0),0))+' kg';
  }
  function desenhoItens() {
    const host=$('#prodItens'),tot=$('#prodTotais');if(!host)return;
    const t=el('table'),head=t.createTHead().insertRow(),body=t.createTBody();
    for(const x of ['Descrição genérica (sem marca)','Quantidade','Peso unit. kg','Volumes por unidade','Peso total kg',''])head.append(el('th',x));
    itens.forEach((x,i)=>{
      const tr=body.insertRow();
      for(const [c,type] of [['descricao_generica','text'],['quantidade','number'],['peso_individual_kg','text'],['volumes_por_unidade','number']]){
        const input=el('input');input.type=type;input.value=x[c];input.disabled=!podeEditar();
        input.setAttribute('aria-label',c+' do item '+(i+1));
        input.oninput=()=>{x[c]=input.value;marcas.clear();tot.textContent=totais();tr.querySelector('.prod-peso').textContent=pt((Number(x.quantidade)||0)*(kg(x.peso_individual_kg)||0));};
        tr.insertCell().append(input);
      }
      const peso=tr.insertCell();peso.className='prod-peso';peso.textContent=pt((Number(x.quantidade)||0)*(kg(x.peso_individual_kg)||0));
      const td=tr.insertCell();if(podeEditar()){const excluir=el('button','Remover','sec');excluir.type='button';excluir.onclick=()=>{itens.splice(i,1);marcas.clear();desenhoItens();};td.append(excluir);}
    });
    host.replaceChildren(t);tot.textContent=totais();
    desenhoMarcas();
  }
  function desenhoMarcas() {
    const host=$('#prodMarcas');if(!host)return;
    const t=el('table'),h=t.createTHead().insertRow(),body=t.createTBody();
    for(const x of ['Item genérico','Qtd.','SKU com marca para etiqueta','Descrição conferida'])h.append(el('th',x));
    itens.forEach((x,i)=>{
      const tr=body.insertRow();tr.insertCell().textContent=x.descricao_generica||'Item '+(i+1);
      tr.insertCell().textContent=x.quantidade;
      const input=el('input');input.maxLength=80;input.value=marcas.get(i)?.sku||'';input.setAttribute('aria-label','SKU com marca do item '+(i+1));
      input.oninput=()=>{marcas.delete(i);tr.lastChild.textContent='Pendente de conferência';};
      tr.insertCell().append(input);tr.insertCell().textContent=marcas.get(i)?.descricao||'Pendente de conferência';
    });
    host.replaceChildren(t);
  }
  function composicoes() {
    corpo.innerHTML='<form id="prodAbrirCesta" class="prod-filtros prod-busca-cesta"><label class="prod-largo">Buscar cesta pelo nome ou SKU<input id="prodCestaSku" maxlength="160" placeholder="Ex.: Cesta básica ou SKU cadastrado" autocomplete="off"></label><button type="submit">Buscar cesta</button></form><div id="prodResultadoCestas" class="prod-resultado-cestas" aria-live="polite"></div><div id="prodCestasLista" class="prod-cestas-existentes"></div><h3>Composição genérica da cesta</h3><div id="prodDetalhe"></div>';
    const form=$('#prodAbrirCesta'),resultados=$('#prodResultadoCestas');
    form.onsubmit=e=>{
      e.preventDefault();
      const termo=trim($('#prodCestaSku').value);
      if(!termo)return msg('Digite um nome ou SKU para encontrar a cesta.',true);
      executar(async()=>{
        const r=await rpc('bigmais_exp_consultar_catalogo_v2',{
          p_modo:'TODOS',p_busca:termo,p_departamento:null,p_unidade:null,p_limite:60,
          p_cursor_descricao:null,p_cursor_sku:null,p_cursor_id:null
        });
        if(!r||!Array.isArray(r.registros))throw Error('Busca de cestas indisponível.');
        // Não confundir um produto comum com uma cesta: composição só para cesta, kit ou combo.
        const candidatos=r.registros.filter(p=>/\b(cesta|kit|combo)\b/i.test(p.descricao||''));
        resultados.replaceChildren();
        if(!candidatos.length){
          resultados.append(el('p','Nenhuma cesta encontrada. Pesquise por parte do nome ou pelo SKU exato.','nota'));
          msg('A busca por cesta também aceita nomes, não apenas números de SKU.');return;
        }
        const lista=el('div',null,'prod-cesta-resultados');
        lista.append(el('p',candidatos.length+' cesta(s) encontradas. Selecione a composição desejada.','nota'));
        const tabela=el('table'),head=tabela.createTHead().insertRow(),body=tabela.createTBody();
        for(const c of ['SKU','Descrição','Ação'])head.append(el('th',c));
        for(const item of candidatos) {
          const linha=body.insertRow();
          linha.insertCell().textContent=item.sku;
          linha.insertCell().textContent=item.descricao;
          const b=el('button','Abrir composição','sec');b.type='button';
          b.onclick=()=>executar(()=>carregarCesta(item.id));
          linha.insertCell().append(b);
        }
        lista.append(tabela);resultados.append(lista);
        msg(r.total>60?'Mostrando as primeiras 60 correspondências. Refine o nome para localizar outras.':'');
      });
    };
    if(!cesta){
      $('#prodDetalhe').textContent='Busque por nome ou SKU e selecione a cesta antes de cadastrar sua composição.';
      executar(async()=>{
        const d=await rpc('bigmais_exp_cestas_listar_v1',{p_busca:null});
        if(!Array.isArray(d))throw Error('Não foi possível consultar as composições cadastradas.');
        const box=$('#prodCestasLista');if(!box)return;
        box.replaceChildren(el('p',d.length?'Composições já cadastradas:':'Ainda não existem composições cadastradas.','nota'));
        for(const item of d.slice(0,60)){
          const b=el('button',item.sku+' · '+item.descricao,'sec');
          b.type='button';b.onclick=()=>executar(()=>carregarCesta(item.produto_id));
          box.append(b);
        }
      });
      return;
    }
    $('#prodCestaSku').value=cesta.descricao;
    const detalhe=$('#prodDetalhe');
    detalhe.innerHTML='<p class="prod-cesta-nome" id="prodNomeCesta"></p><p class="prod-totais" id="prodTotais"></p><div class="prod-tabela tableWrap" id="prodItens"></div><div class="prod-acoes"><button class="sec" type="button" id="prodAdicionar">+ Adicionar item</button><button type="button" id="prodSalvar">Salvar composição</button></div><h3>Etiquetas — produtos com marca apenas para impressão</h3><p class="nota">Após montar fisicamente as cestas, informe e confira o SKU da marca utilizada para cada componente. Esses SKUs não serão salvos na composição.</p><div class="prod-impressao" id="prodMarcas"></div><div class="prod-etiquetas-acoes"><label class="prod-qtd-etiquetas">Quantidade de cestas / etiquetas<input type="number" min="1" max="100" step="1" value="1" id="prodQtd"></label><div class="prod-etiquetas-botoes"><button type="button" id="prodConferir">Conferir SKUs</button><button type="button" class="sec" id="prodA4">Imprimir A4 (uma folha)</button><button type="button" class="sec" id="prodArgox">Etiquetas Argox</button></div></div>';
    $('#prodNomeCesta').textContent=cesta.descricao+' · SKU '+cesta.sku+' · versão '+cesta.versao;
    $('#prodAdicionar').hidden=!podeEditar();$('#prodSalvar').hidden=!podeEditar();
    $('#prodAdicionar').onclick=()=>{itens.push({descricao_generica:'',quantidade:1,peso_individual_kg:0,volumes_por_unidade:1});marcas.clear();desenhoItens();};
    $('#prodSalvar').onclick=()=>{
      let dados;try{dados=validarItens();}catch(err){return msg(err.message,true);}
      if(!confirm('Atualizar composição genérica da cesta '+cesta.sku+'? Os pedidos existentes não serão alterados.'))return;
      executar(async()=>{
        const r=await rpc('bigmais_exp_cestas_gravar_v1',{p_produto_id:cesta.produto_id,p_versao:cesta.versao,p_itens:dados});
        if(!r?.sucesso)throw Error('Gravação não confirmada.');
        cesta.versao=r.versao;marcas.clear();desenhoMarcas();
        $('#prodNomeCesta').textContent=cesta.descricao+' · SKU '+cesta.sku+' · versão '+cesta.versao;
        msg('Composição salva: '+r.itens+' itens · '+r.volumes+' volumes · '+pt(r.peso_kg)+' kg');
      });
    };
    $('#prodConferir').onclick=()=>executar(async()=>{
      const campos=[...$('#prodMarcas').querySelectorAll('input')],novos=new Map();
      if(!itens.length||campos.some(x=>!trim(x.value)))throw Error('Informe o SKU real de todos os itens.');
      for(let i=0;i<campos.length;i++){
        const sku=trim(campos[i].value),r=await rpc('bigmais_exp_buscar_produto',{p_tipo:'SKU',p_codigo:sku});
        if(!r?.encontrado||r.ambiguo||r.produto?.sku!==sku)throw Error('SKU inválido ou ambíguo na linha '+(i+1)+': '+sku);
        novos.set(i,{sku:r.produto.sku,descricao:r.produto.descricao});
      }
      marcas=novos;desenhoMarcas();
      msg('SKUs conferidos. A seleção de marcas vale somente para esta impressão.');
    });
    $('#prodA4').onclick=()=>imprimir(false);
    $('#prodArgox').onclick=()=>imprimir(true);
    desenhoItens();
  }
  function imprimir(argox) {
    let validos;try{validos=validarItens();}catch(e){return msg(e.message,true);}
    const qtd=Number($('#prodQtd')?.value);
    if(!Number.isInteger(qtd)||qtd<1||qtd>100)return msg('Informe uma quantidade de 1 a 100 cestas.',true);
    if(argox&&marcas.size!==validos.length)return msg('Antes de imprimir etiquetas, confira os SKUs reais de todos os itens.',true);
    const conferido=marcas.size===validos.length;
    const sortidos=validos.map((v,i)=>({
      quantidade:v.quantidade,sku:conferido?marcas.get(i).sku:'—',
      descricao:conferido?marcas.get(i).descricao:v.descricao_generica
    })).sort((a,b)=>a.descricao.localeCompare(b.descricao,'pt-BR',{sensitivity:'base'}));
    if(argox&&sortidos.length>40)return msg('Esta composição tem mais de 40 itens. Confira o uso em A4; não será gerada uma etiqueta truncada.',true);
    const titulo=escapar(cesta.descricao),sku=escapar(cesta.sku);
    const informacoes=validos.length+' itens · '+validos.reduce((s,v)=>s+v.quantidade*v.volumes_por_unidade,0)+
      ' volumes · '+pt(validos.reduce((s,v)=>s+v.quantidade*v.peso_individual_kg,0))+' kg';
    const linhas=sortidos.map(x=>'<tr><td class="qtd">'+x.quantidade+'×</td><td class="sku">'+escapar(x.sku)+'</td><td>'+escapar(x.descricao)+'</td></tr>').join('');
    const tabela='<table><thead><tr><th>Qtd.</th><th>SKU</th><th>Produto</th></tr></thead><tbody>'+linhas+'</tbody></table>';
    const folha=n=>'<section class="etiqueta"><header><h1>'+titulo+'</h1><div class="subtitulo">'+
      (argox?'Cesta '+n+' de '+qtd:'Composição da cesta')+' · SKU '+sku+'</div><div class="resumo">'+
      escapar(informacoes)+'</div></header>'+tabela+'</section>';
    const folhas=argox?Array.from({length:qtd},(_,i)=>folha(i+1)).join(''):folha(1);
    // Cada seção da Argox equivale a UMA etiqueta física e UMA página de impressão.
    const fonte=sortidos.length<=15?'9pt':sortidos.length<=25?'7.5pt':'6.5pt';
    const css='@page{size:'+(argox?'100mm 150mm':'A4')+';margin:0}*{box-sizing:border-box}html,body{padding:0;margin:0;font-family:Arial,Helvetica,sans-serif;color:#111;background:#fff}'+
      '.etiqueta{width:'+(argox?'100mm':'210mm')+';min-height:'+(argox?'150mm':'297mm')+';padding:'+(argox?'3mm 4mm':'13mm')+';break-after:page;page-break-after:always;break-inside:avoid}'+
      '.etiqueta:last-child{break-after:auto;page-break-after:auto}header{text-align:center;margin:0 0 2mm}h1{font-size:'+(argox?'11':'19')+'pt;margin:0 0 2mm;font-weight:800;line-height:1.12}'+
      '.subtitulo{font-size:'+(argox?'8':'11')+'pt;font-weight:700}.resumo{font-size:'+(argox?'7':'9')+'pt;margin-top:1mm}'+
      'table{table-layout:fixed;width:100%;border-collapse:collapse;font-size:'+(argox?fonte:'10pt')+';line-height:1.18}td,th{text-align:left;vertical-align:top;padding:'+(argox?'1.1mm .5mm':'1.7mm 1mm')+';overflow-wrap:anywhere;border-bottom:1px solid #ddd}th{font-weight:800}'+
      'td.qtd,th:first-child{width:12%;font-weight:700}td.sku,th:nth-child(2){width:22%;font-weight:700}'+
      '@media screen{body{background:#eff2f5;padding:12px}.etiqueta{min-height:0;'+(argox?'height:150mm;':'')+'margin:0 auto 12px;background:white;box-shadow:0 1px 6px #0002}}'+
      '@media print{body{background:white}.etiqueta{margin:0;box-shadow:none}thead{display:table-header-group}}';
    const w=window.open('','_blank');
    if(!w)return msg('Autorize a abertura da janela de impressão no navegador.',true);
    w.document.open();
    w.document.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Etiquetas da cesta '+sku+'</title><style>'+css+'</style></head><body>'+folhas+'</body></html>');
    w.document.close();
    w.focus();
    w.print();
    msg(argox?'Preparadas '+qtd+' páginas: uma etiqueta por cesta. Confira a mídia configurada na impressora Argox.':'Composição A4 preparada para impressão.');
  }
  return {abrir(){
    if(!podeLer()||ocupado()||document.getElementById('painelProdutos')?.hidden)return false;
    if(!dialog)prepararPainel();
    if(dialog.dataset.prodAtivo==='true')return true;
    abertura++;cesta=null;itens=[];marcas.clear();csv=[];
    dialog.dataset.prodAtivo='true';
    selecionar('consulta');
    return true;
  },fechar(){
    if(!dialog||dialog.dataset.prodAtivo!=='true')return;
    // Invalida buscas antigas ao sair do módulo ou encerrar a sessão.
    abertura++;dialog.dataset.prodAtivo='false';
    cesta=null;itens=[];marcas.clear();csv=[];
    if(corpo)corpo.replaceChildren();
    msg('');
  }};
}
