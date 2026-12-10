'use strict';

// Dados reais somente no portal autenticado; a demonstração permanece isolada.
function portalValidarEquipeColaboradores(d, contexto) {
  const data = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  const texto = v => typeof v === 'string';
  const ids = a => new Set(a.map(x=>x.id)).size === a.length;
  const lojas = contexto?.lojas || [];
  const falhar = () => { throw Error('Resposta da equipe inválida ou fora do escopo.'); };
  if (!d || d.limite !== 250 || !data(d.hoje) || typeof d.pode_vincular !== 'boolean' ||
      !Array.isArray(d.lojas) || !Array.isArray(d.equipe) || !Array.isArray(d.candidatos) ||
      d.equipe.length > 250 || d.candidatos.length > 250 ||
      d.lojas.some(l=>!l || !texto(l.id) || !texto(l.rotulo) || !lojas.some(x=>x.id===l.id)) ||
      !ids(d.lojas) || (d.pode_vincular && contexto.perfil!=='admin') ||
      (!d.pode_vincular && d.candidatos.length)) falhar();
  if (d.equipe.some(p=>!p || !texto(p.id) || !texto(p.nome) || !texto(p.cargo) ||
      !d.lojas.some(l=>l.id===p.loja) || !['Ativo','Inativo'].includes(p.situacao) ||
      !data(p.inicio) || (p.fim!==null && (!data(p.fim) || p.fim<p.inicio)) ||
      Object.hasOwn(p,'cpf') || Object.hasOwn(p,'telefone') ||
      (d.pode_vincular ? !/^[a-f0-9]{32}$/.test(p.revisao||'') : p.revisao!==null) ||
      !Array.isArray(p.historico) || p.historico.length>50 || (!d.pode_vincular && p.historico.length>0) ||
      p.historico.some(h=>!h || !data(h.inicio) || !data(h.fim) || h.fim<h.inicio ||
        !texto(h.encerrado_em) || !Number.isFinite(Date.parse(h.encerrado_em)))) || !ids(d.equipe)) falhar();
  if (d.candidatos.some(p=>!p || !texto(p.id) || !texto(p.nome) ||
      (p.chapa!==null && !texto(p.chapa)) || (p.cargo!==null && !texto(p.cargo)) ||
      !/^[a-f0-9]{32}$/.test(p.revisao||'') || !Array.isArray(p.lojas) || !p.lojas.length ||
      p.lojas.some(id=>!d.lojas.some(l=>l.id===id)) || d.equipe.some(e=>e.id===p.id) ||
      Object.hasOwn(p,'cpf') || Object.hasOwn(p,'telefone')) || !ids(d.candidatos)) falhar();
  if (!Array.isArray(d.cargos) || (!d.pode_vincular && d.cargos.length) || !ids(d.cargos) ||
      d.cargos.some(c=>!c || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(c.id||'') ||
        !texto(c.nome) || !c.nome.trim() || !texto(c.descricao))) falhar();
  return d;
}

function portalPrepararColaboradorSetorial(campos,dados) {
  const nome=String(campos.nome||'').trim(), chapa=String(campos.chapa||'').trim().toUpperCase();
  const cpf=String(campos.cpf||'').replace(/\D/g,''), telefone=String(campos.telefone||'').replace(/\D/g,'');
  if(!nome || nome.length>160 || /^[=+@-]/.test(nome) || /[<>\x00-\x1f\x7f]/.test(nome) ||
     !/^[A-Z0-9]{1,40}$/.test(chapa) || !/^[0-9]{11}$/.test(cpf) || !/^([0-9]{10,11})?$/.test(telefone))
    throw Error('Confira nome, chapa, CPF e telefone.');
  if(!dados?.pode_vincular || !dados.cargos.some(c=>c.id===campos.cargo) ||
     !dados.lojas.some(l=>l.id===campos.loja))throw Error('Selecione cargo e loja autorizada.');
  return {p_nome:nome,p_chapa:chapa,p_cpf:cpf,p_telefone:telefone,p_cargo:campos.cargo,p_loja:campos.loja};
}

function portalCriarEquipeColaboradores({post,sessao,contexto,podeAcessar,ocupado,definirOcupado}) {
  const $=id=>document.getElementById(id);
  const painel=$('painelColaboradoresReal'), lista=$('colRealLista'), filtro=$('colRealFiltro');
  const pessoa=$('colRealPessoa'), loja=$('colRealLoja'), mensagem=$('colRealMsg');
  const novoDialog=$('colRealNovoDialog'), novoForm=$('colRealNovoForm');
  const jornadas=portalCriarJornadasReais({post,sessao,contexto,podeAcessar,ocupado,definirOcupado});
  const registros=portalCriarRegistrosReais({post,sessao,contexto,podeAcessar,ocupado,definirOcupado});
  let dados=null, geracao=0, emCurso=false, pagina=0, assinatura='';
  const escopo=()=>JSON.stringify([contexto()?.perfil,contexto()?.acoes,contexto()?.lojas]);
  const vigente=(t,g)=>sessao()===t && geracao===g && podeAcessar() && !painel.hidden && assinatura===escopo();
  const rotulo=id=>dados?.lojas.find(l=>l.id===id)?.rotulo || id;
  const formatar=v=>v ? v.split('-').reverse().join('/') : '—';

  function limpar() {
    geracao++;
    dados=null;
    assinatura='';
    pagina=0;
    lista.replaceChildren();
    pessoa.replaceChildren();
    loja.replaceChildren();
    filtro.replaceChildren();
    $('colRealSituacao').value='ativos';
    $('colRealVincular').hidden=true;
    $('colRealNovo').hidden=true;
    limparNovo();
    jornadas.limpar();
    registros.limpar();
    $('colRealDemo').hidden=true;
    fecharNovoEvento();
    $('colRealPagina').textContent='';
    $('colRealResumo').textContent='';
    mensagem.textContent='';
  }

  function sync() {
    if (painel.hidden) return;
    jornadas.sync();
    registros.sync();
    if (!podeAcessar() || (dados && assinatura!==escopo())) {
      limpar();
      mensagem.textContent='A autorização mudou. Atualize a equipe ou volte ao início.';
    }
    const bloqueado=!podeAcessar() || ocupado() || emCurso;
    for (const id of ['colRealAtualizar','colRealFiltro','colRealSituacao','colRealPessoa','colRealLoja','colRealSalvar','colRealAnterior','colRealProxima'])
      $(id).disabled=bloqueado;
    $('colRealDemo').hidden=contexto()?.perfil!=='admin';
    $('colRealNovo').hidden=!dados?.pode_vincular;
    $('colRealNovo').disabled=bloqueado || !dados?.cargos.length || !dados?.lojas.length;
    for(const el of novoForm.querySelectorAll('input,select,button'))el.disabled=bloqueado;
    for(const b of lista.querySelectorAll('button')) b.disabled=bloqueado;
    $('colRealSalvar').disabled=bloqueado || !dados?.pode_vincular || !pessoa.value || !loja.value;
    $('colRealAnterior').disabled=bloqueado || pagina===0;
    $('colRealProxima').disabled=bloqueado || (pagina+1)*15>=filtrados().length;
    $('colEventoPessoa').disabled=bloqueado;
    $('colEventoAbrir').disabled=bloqueado||!$('colEventoPessoa').value;
    if(!podeNovoEvento())fecharNovoEvento();
  }

  function filtrados() {
    return (dados?.equipe||[]).filter(p=>{
      if(filtro.value && p.loja!==filtro.value)return false;
      const ativo=p.situacao==='Ativo' && p.inicio<=dados.hoje && (!p.fim || p.fim>dados.hoje);
      const s=$('colRealSituacao').value;
      return s==='todos' || (s==='ativos' ? ativo : !ativo);
    });
  }

  function render() {
    lista.replaceChildren();
    const itens=filtrados();
    pagina=Math.min(pagina,Math.max(0,Math.ceil(itens.length/15)-1));
    const ativos=itens.filter(p=>p.situacao==='Ativo' && p.inicio<=dados.hoje && (!p.fim || p.fim>dados.hoje)).length;
    $('colRealResumo').textContent=ativos+' integrante(s) ativo(s) · '+itens.length+' vínculo(s)';
    if (!itens.length) {
      const p=document.createElement('p');
      p.className='nota';p.textContent='Nenhum vínculo setorial cadastrado nesta seleção.';
      lista.append(p);
    } else {
      const table=document.createElement('table');
      const head=table.createTHead().insertRow();
      for (const titulo of ['Nome','Cargo funcional','Loja','Início','Encerramento','Situação',...(jornadas.podeConsultar()?['Jornada']:[]),...(registros.podeConsultar()?['Registros e eventos']:[]),...(dados.pode_vincular?['Vínculo e histórico']:[])]) {
        const th=document.createElement('th');th.textContent=titulo;head.append(th);
      }
      const body=table.createTBody();
      for (const p of itens.slice(pagina*15,(pagina+1)*15)) {
        const tr=body.insertRow();
        const encerrado=!!p.fim && p.fim<=dados.hoje;
        const situacao=encerrado?'Encerrado':p.situacao==='Inativo'?'Inativo':p.inicio>dados.hoje?'Previsto':'Ativo';
        for(const v of [p.nome,p.cargo||'—',rotulo(p.loja),formatar(p.inicio),formatar(p.fim),situacao])tr.insertCell().textContent=v;
        if(jornadas.podeConsultar()){
          const b=document.createElement('button');b.type='button';b.className='sec';b.textContent='Jornada';b.onclick=()=>jornadas.abrir(p);tr.insertCell().append(b);
        }
        if(registros.podeConsultar()){
          const b=document.createElement('button');b.type='button';b.className='sec';b.textContent='Registros';b.onclick=()=>registros.abrir(p);tr.insertCell().append(b);
        }
        if(dados.pode_vincular){
          const td=tr.insertCell(), acoes=document.createElement('div');
          acoes.className='actions';
          if((encerrado && p.situacao==='Ativo') || (!p.fim && p.inicio<=dados.hoje)){
            const b=document.createElement('button');
            b.type='button';b.className='sec';b.textContent=encerrado?'Reativar vínculo':'Encerrar vínculo';
            b.onclick=()=>alterarVinculo(p,encerrado?'reativar':'encerrar');
            acoes.append(b);
          }
          td.append(acoes);
          if(p.historico.length){
            const detalhe=document.createElement('details'), resumo=document.createElement('summary');
            resumo.textContent='Histórico ('+p.historico.length+(p.historico.length===50?'+':'')+')';
            detalhe.append(resumo);
            for(const h of p.historico){
              const linha=document.createElement('p');linha.className='nota';
              linha.textContent=formatar(h.inicio)+' a '+formatar(h.fim)+' · encerrado em '+
                new Date(h.encerrado_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
              detalhe.append(linha);
            }
            td.append(detalhe);
          }
        }
      }
      lista.append(table);
    }
    $('colRealPagina').textContent='Página '+(pagina+1)+' de '+Math.max(1,Math.ceil(itens.length/15));
    sync();
  }

  function selecionarPessoa() {
    const p=dados?.candidatos.find(x=>x.id===pessoa.value);
    loja.replaceChildren(new Option('Selecione uma loja',''));
    for(const id of p?.lojas||[])loja.add(new Option(rotulo(id),id));
    if(p?.lojas.length===1)loja.value=p.lojas[0];
    sync();
  }

  function montar(d) {
    dados=portalValidarEquipeColaboradores(d,contexto());
    filtro.replaceChildren(new Option('Todas as lojas habilitadas',''));
    for(const l of d.lojas)filtro.add(new Option(l.rotulo,l.id));
    pessoa.replaceChildren(new Option('Selecione um funcionário',''));
    for(const p of d.candidatos)pessoa.add(new Option(p.nome+(p.chapa?' · '+p.chapa:'')+' · '+(p.cargo||'Sem cargo'),p.id));
    $('colRealVincular').hidden=!d.pode_vincular;
    $('colRealLimite').textContent=d.equipe.length===250 || d.candidatos.length===250?'A consulta está limitada a 250 registros por lista.':'';
    selecionarPessoa();
    render();
  }

  async function carregar(situacao='ativos') {
    if(!podeAcessar() || painel.hidden || ocupado() || emCurso)return;
    limpar();
    assinatura=escopo();
    const t=sessao(),g=geracao;
    emCurso=true;definirOcupado(true);mensagem.textContent='Consultando equipe...';
    try {
      const {data}=await post('/rest/v1/rpc/bigmais_exp_colaboradores_equipe_listar_v1',{},true);
      if(!vigente(t,g))return;
      $('colRealSituacao').value=typeof situacao==='string'?situacao:'ativos';
      montar(data);mensagem.textContent='';
    } catch(err) {
      if(vigente(t,g))mensagem.textContent=err.message||'Consulta indisponível.';
    } finally {emCurso=false;definirOcupado(false);sync();}
  }

  $('colRealAtualizar').onclick=()=>carregar($('colRealSituacao').value);
  $('colRealSituacao').onchange=()=>{if(dados){pagina=0;render();}};
  filtro.onchange=()=>{if(dados){pagina=0;render();}};
  pessoa.onchange=selecionarPessoa;
  loja.onchange=sync;
  $('colRealAnterior').onclick=()=>{if(dados && pagina>0){pagina--;render();}};
  $('colRealProxima').onclick=()=>{if(dados && (pagina+1)*15<filtrados().length){pagina++;render();}};
  $('colRealForm').onsubmit=async e=>{
    e.preventDefault();
    const p=dados?.candidatos.find(x=>x.id===pessoa.value),l=loja.value;
    if(!podeAcessar() || ocupado() || emCurso || !dados?.pode_vincular || !p?.lojas.includes(l))return;
    if(!confirm('Vincular '+p.nome+' à equipe de '+rotulo(l)+'? A conta, tarifas e demais atuações serão preservadas.'))return;
    const t=sessao(),g=geracao;
    let atualizar=false;
    emCurso=true;definirOcupado(true);mensagem.textContent='Registrando vínculo...';
    try{
      const {data}=await post('/rest/v1/rpc/bigmais_exp_colaboradores_vincular_existente_v1',{
        p_pessoa:p.id,p_loja:l,p_revisao:p.revisao
      },true);
      if(!vigente(t,g))return;
      if(data?.id!==p.id || data.loja!==l)throw Error('Vínculo não confirmado.');
      atualizar=true;
    }catch(err){
      if(vigente(t,g)){
        limpar();
        mensagem.textContent=(err.message||'Não foi possível confirmar o vínculo.')+' Atualize antes de tentar novamente.';
      }
    }finally{emCurso=false;definirOcupado(false);sync();}
    if(atualizar && vigente(t,g))await carregar();
  };
  async function alterarVinculo(p,acao){
    if(!podeAcessar() || ocupado() || emCurso || !dados?.pode_vincular || !dados.equipe.includes(p))return;
    const encerrar=acao==='encerrar';
    if(!confirm((encerrar?'Encerrar':'Reativar')+' o vínculo setorial de '+p.nome+'? As demais atuações e acessos serão preservados.'))return;
    const t=sessao(),g=geracao;
    let atualizar=false;
    emCurso=true;definirOcupado(true);mensagem.textContent='Atualizando vínculo...';
    try{
      const {data}=await post('/rest/v1/rpc/bigmais_exp_colaboradores_situacao_vinculo_v1',{
        p_pessoa:p.id,p_revisao:p.revisao,p_acao:acao
      },true);
      if(!vigente(t,g))return;
      if(data?.id!==p.id || data.acao!==acao)throw Error('Alteração não confirmada.');
      atualizar=true;
    }catch(err){
      if(vigente(t,g)){
        limpar();
        mensagem.textContent=(err.message||'Não foi possível confirmar a alteração.')+' Atualize a equipe.';
      }
    }finally{emCurso=false;definirOcupado(false);sync();}
    if(atualizar && vigente(t,g))await carregar(encerrar?'todos':'ativos');
  }
  function limparNovo(){
    if(novoDialog.open)novoDialog.close();
    novoForm.reset();
    $('colNovoCargo').replaceChildren();
    $('colNovoLoja').replaceChildren();
    $('colNovoDescricao').textContent='';
    $('colNovoMsg').textContent='';
  }
  function descreverCargo(){
    $('colNovoDescricao').textContent=dados?.cargos.find(c=>c.id===$('colNovoCargo').value)?.descricao||'';
  }
  $('colRealNovo').onclick=()=>{
    if(!podeAcessar() || ocupado() || emCurso || !dados?.pode_vincular)return;
    limparNovo();
    $('colNovoCargo').add(new Option('Selecione um cargo',''));
    for(const c of dados.cargos)$('colNovoCargo').add(new Option(c.nome,c.id));
    $('colNovoLoja').add(new Option('Selecione a loja',''));
    for(const l of dados.lojas)$('colNovoLoja').add(new Option(l.rotulo,l.id));
    if(dados.lojas.length===1)$('colNovoLoja').value=dados.lojas[0].id;
    novoDialog.showModal();
    sync();
  };
  $('colNovoCargo').onchange=descreverCargo;
  $('colNovoCpf').addEventListener('input',()=>portalMascaraCPF($('colNovoCpf')));
  $('colNovoTelefone').addEventListener('input',()=>portalMascaraTelefone($('colNovoTelefone')));
  $('colNovoCancelar').onclick=()=>{if(!emCurso)limparNovo();};
  novoDialog.addEventListener('cancel',e=>{e.preventDefault();if(!emCurso)limparNovo();});
  novoForm.onsubmit=async e=>{
    e.preventDefault();
    if(!podeAcessar() || ocupado() || emCurso || !dados?.pode_vincular || !novoDialog.open)return;
    let payload;
    try{
      payload=portalPrepararColaboradorSetorial({
        nome:$('colNovoNome').value,chapa:$('colNovoChapa').value,cpf:$('colNovoCpf').value,
        telefone:$('colNovoTelefone').value,cargo:$('colNovoCargo').value,loja:$('colNovoLoja').value
      },dados);
    }catch(err){$('colNovoMsg').textContent=err.message;return;}
    const t=sessao(),g=geracao;
    let atualizar=false;
    emCurso=true;definirOcupado(true);$('colNovoMsg').textContent='Cadastrando colaborador...';
    try{
      const {data}=await post('/rest/v1/rpc/bigmais_exp_colaboradores_criar_setorial_v1',payload,true);
      if(!vigente(t,g))return;
      if(typeof data?.id!=='string' || data.loja!==payload.p_loja)throw Error('Cadastro não confirmado.');
      limparNovo();atualizar=true;
    }catch(err){
      if(vigente(t,g)){
        limpar();
        mensagem.textContent=(err.message||'Não foi possível confirmar o cadastro.')+' Atualize a equipe antes de tentar novamente.';
      }
    }finally{emCurso=false;definirOcupado(false);sync();}
    if(atualizar && vigente(t,g))await carregar();
  };
  function podeNovoEvento(){
    return podeAcessar()&&contexto()?.acoes?.includes('gerenciar_eventos')&&contexto()?.acoes?.includes('consultar_agenda')&&registros.podeConsultar();
  }
  function fecharNovoEvento(){
    $('colEventoRapido').hidden=true;$('colEventoPessoa').replaceChildren();
  }
  async function abrirNovoEvento(){
    if(!podeNovoEvento()||painel.hidden||ocupado()||emCurso)return;
    const t=sessao();
    await carregar('ativos');
    if(t!==sessao()||!dados||!podeNovoEvento()||painel.hidden)return;
    const select=$('colEventoPessoa');
    select.replaceChildren(new Option('Selecione um colaborador',''));
    for(const p of filtrados())select.add(new Option(p.nome+' · '+rotulo(p.loja),p.id));
    $('colEventoRapido').hidden=false;
    if(select.options.length===1)mensagem.textContent='Nenhum colaborador vigente nas lojas habilitadas.';
    sync();select.focus();
  }
  $('colEventoPessoa').onchange=sync;
  $('colEventoFechar').onclick=fecharNovoEvento;
  $('colEventoAbrir').onclick=()=>{
    if(!podeNovoEvento()||ocupado()||emCurso||painel.hidden)return;
    const p=filtrados().find(x=>x.id===$('colEventoPessoa').value);
    if(!p)return;
    fecharNovoEvento();registros.abrir(p,'evento');
  };
  return {carregar,limpar,sync,abrirNovoEvento};
}
