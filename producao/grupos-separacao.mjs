// Grupo adicional ao departamento de origem. Chaves e revisões vêm do servidor.
export function grupoSeparacao(i) {
  const g = i.grupo_separacao;
  if (g == null) return {chave:'geral',nome:'Geral',revisao:'0'};
  if (typeof g.nome !== 'string' || !g.nome.trim() || g.nome.length > 80 ||
      !/^(geral|anterior|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(g.chave) ||
      typeof g.revisao !== 'string' || !/^\d{1,18}$/.test(g.revisao)) throw Error('Grupo de separação inválido.');
  return {chave:g.chave,nome:g.nome,revisao:g.revisao};
}
export function chaveGrupoSeparacao(i) {
  const g=grupoSeparacao(i);
  return JSON.stringify([i.departamento,g.chave,g.revisao]);
}
export function rotuloGrupoSeparacao(i) {
  return (i.departamento || 'Sem departamento')+' — '+grupoSeparacao(i).nome;
}
export function catalogoGruposSeparacao(itens) {
  const grupos=new Map();
  for (const i of itens) {
    if (!i.departamento) continue;
    const chave=chaveGrupoSeparacao(i);
    if (!grupos.has(chave)) grupos.set(chave,{chave,nome:rotuloGrupoSeparacao(i),lojas:new Set()});
    grupos.get(chave).lojas.add(i.loja||i.loja_id);
  }
  return [...grupos.values()].sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'));
}
export function codigosGrupoSeparacao(valor) {
  const skus=String(valor??'').split(/[\n,;\t ]+/).map(x=>x.trim()).filter(Boolean);
  if (skus.length>3000 || skus.some(x=>x.length>32)) throw Error('Use até 3.000 códigos de produto, com até 32 caracteres cada.');
  return [...new Set(skus)].sort();
}
export function validarConfiguracaoGrupos(d) {
  if(d?.modo!=='GRUPOS_SEPARACAO'||!Array.isArray(d.grupos)||!Array.isArray(d.lojas)||
    d.lojas.some(l=>typeof l?.id!=='string'||typeof l.nome!=='string')||
    d.grupos.some(g=>typeof g?.id!=='string'||!d.lojas.some(l=>l.id===g.loja)||typeof g.departamento!=='string'||typeof g.nome!=='string'||typeof g.ativo!=='boolean'||typeof g.revisao!=='string'||!Array.isArray(g.skus)||g.skus.some(s=>typeof s!=='string')))throw Error('Configuração não confirmada.');
  return d;
}

// Janela modal, somente para quem possui acesso de administração confirmado no servidor.
export function criarJanelaGrupos({host,consultar,obterItens,aoSalvar,atual}) {
  const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const bot=(txt,fn)=>{const e=el('button',txt);e.type='button';e.className='sec';e.onclick=fn;return e;};
  const dialog=el('dialog'),form=el('form'),titulo=el('h3','Grupos de separação'),msg=el('p');
  msg.setAttribute('role','status');msg.setAttribute('aria-live','polite');
  const lista=el('select'),loja=el('select'),depto=el('input'),nome=el('input'),ativo=el('input'),busca=el('input'),codigos=el('textarea'),produtos=el('div'),dl=el('datalist');
  dl.id='producaoDepartamentosGruposV1';depto.setAttribute('list',dl.id);depto.maxLength=120;nome.maxLength=80;
  ativo.type='checkbox';ativo.checked=true;busca.type='search';busca.placeholder='Código, descrição ou EAN';codigos.rows=5;codigos.maxLength=120000;
  const label=(txt,c)=>{const l=el('label',txt);l.append(c);return l;};
  const aviso=el('p','O grupo vale para a loja selecionada. Produtos não vinculados ficam em Geral. Grupos inativos reservam os códigos até que sejam removidos.','nota');
  produtos.className='producao-multi-lista';produtos.style.maxHeight='240px';produtos.style.overflowY='auto';
  let dados=null,edicao=null,busy=false,seq=0;
  const sair=bot('Fechar',()=>{if(!busy)dialog.close();}),salvar=bot('Salvar grupo',()=>gravar()),novo=bot('Novo grupo',()=>editar(null));
  salvar.className='';form.addEventListener('submit',ev=>{ev.preventDefault();gravar();});
  const acoes=el('div');acoes.className='actions';acoes.append(sair,salvar);
  const cb=label('Grupo ativo',ativo);cb.className='check';
  form.append(titulo,aviso,label('Grupo cadastrado',lista),novo,label('Loja',loja),label('Departamento de origem',depto),dl,label('Nome do grupo',nome),cb,
    label('Códigos vinculados (um por linha ou separados por vírgula)',codigos),label('Pesquisar produtos da consulta atual',busca),produtos,msg,acoes);
  dialog.append(form);host.append(dialog);
  function travar(v){busy=v;for(const c of form.querySelectorAll('button,input,textarea,select'))c.disabled=v;loja.disabled=v||!!edicao;depto.disabled=v||!!edicao;}
  function renderProdutos(){
    if(!dados)return;
    dl.replaceChildren(...[...new Set(obterItens().filter(i=>i.loja_id===loja.value&&i.departamento).map(i=>i.departamento))].sort().map(v=>new Option(v,v)));
    let marcados;try{marcados=new Set(codigosGrupoSeparacao(codigos.value));}catch(e){msg.textContent=e.message;return;}
    const termo=busca.value.toLowerCase().trim(),map=new Map();
    for(const i of obterItens())if(i.loja_id===loja.value&&i.departamento===depto.value&&i.sku)map.set(i.sku,i);
    const encontrados=[...map.values()].filter(i=>!termo||[i.sku,i.ean,i.descricao].some(v=>String(v??'').toLowerCase().includes(termo))).sort((a,b)=>String(a.descricao).localeCompare(String(b.descricao),'pt-BR'));
    produtos.replaceChildren(el('p',marcados.size+' código(s) vinculado(s) · '+encontrados.length+' produto(s) encontrados. Até 100 exibidos.'));
    for(const i of encontrados.slice(0,100)){
      const c=el('input');c.type='checkbox';c.checked=marcados.has(i.sku);c.disabled=busy;
      const outro=dados.grupos.find(g=>g.loja===loja.value&&g.departamento===depto.value&&g.id!==edicao?.id&&g.skus.includes(i.sku));
      if(outro)c.disabled=true;
      c.onchange=()=>{const s=new Set(codigosGrupoSeparacao(codigos.value));if(c.checked)s.add(i.sku);else s.delete(i.sku);codigos.value=[...s].sort().join('\n');renderProdutos();};
      const l=el('label');l.className='producao-multi-opcao';l.append(c,el('span',i.sku+' · '+(i.descricao||'')+(outro?' · Já vinculado: '+outro.nome:'')));produtos.append(l);
    }
  }
  function editar(g){edicao=g;lista.value=g?.id||'';loja.value=g?.loja||dados?.lojas[0]?.id||'';depto.value=g?.departamento||'';nome.value=g?.nome||'';ativo.checked=g?.ativo??true;codigos.value=(g?.skus||[]).join('\n');busca.value='';travar(false);renderProdutos();}
  function montar(d){dados=validarConfiguracaoGrupos(d);lista.replaceChildren(new Option('Novo grupo',''),...dados.grupos.map(g=>new Option(g.nome+' · '+g.departamento+' · '+(dados.lojas.find(l=>l.id===g.loja)?.nome||g.loja)+(g.ativo?'':' · Inativo'),g.id)));loja.replaceChildren(...dados.lojas.map(l=>new Option(l.nome,l.id)));editar(null);}
  lista.onchange=()=>editar(dados.grupos.find(g=>g.id===lista.value)||null);
  for(const c of [loja,depto,busca,codigos])c.addEventListener('input',renderProdutos);
  async function gravar(){
    if(busy||!dados||!atual())return;
    try{
      const skus=codigosGrupoSeparacao(codigos.value);
      if(!loja.value||!depto.value.trim()||!nome.value.trim())throw Error('Informe loja, departamento e nome.');
      if(!window.confirm('Salvar esta configuração? Designações anteriores serão preservadas.'))return;
      travar(true);msg.textContent='Salvando…';const g=++seq;
      const r=await consultar('salvar',{id:edicao?.id||null,loja:loja.value,departamento:depto.value.trim(),nome:nome.value.trim(),ativo:ativo.checked,revisao:edicao?.revisao||'0',skus});
      if(g!==seq||!atual())return;
      validarConfiguracaoGrupos(r);travar(false);dialog.close();aoSalvar();
    }catch(e){if(atual()){msg.textContent=e.message||'Grupo não confirmado; feche e consulte novamente.';travar(false);}}
  }
  dialog.addEventListener('cancel',ev=>{ev.preventDefault();if(!busy)dialog.close();});
  return {async abrir(){if(busy||!atual()||dialog.open)return;dados=null;dialog.showModal();travar(true);msg.textContent='Consultando grupos…';const g=++seq;
    try{const r=await consultar('listar',{});if(g!==seq||!atual()||!dialog.open)return;montar(r);msg.textContent='';}
    catch(e){if(g===seq&&atual()){msg.textContent=e.message||'Configuração indisponível.';travar(false);salvar.disabled=true;novo.disabled=true;lista.disabled=true;}}
  },fechar(){seq++;if(dialog.open)dialog.close();dialog.remove();}};
}
