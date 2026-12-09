'use strict';

// Administração das concessões funcionais. A autorização definitiva é do servidor.
const gruposPermissoesColaboradores = [
  ['Cadastro e vínculo', ['consultar_colaboradores', 'cadastrar_colaboradores', 'editar_colaboradores', 'vincular_colaboradores', 'inativar_vinculo_colaborador']],
  ['Jornadas', ['consultar_jornadas', 'gerenciar_jornadas']],
  ['Férias e folgas', ['consultar_ferias_folgas', 'gerenciar_ferias_folgas']],
  ['Registros funcionais', ['consultar_registros_funcionais', 'gerenciar_registros_funcionais']],
  ['Medidas disciplinares', ['consultar_advertencias', 'registrar_advertencias']],
  ['Atestados', ['consultar_atestados', 'registrar_atestados']],
  ['Auditoria', ['consultar_auditoria_colaboradores']],
  ['Agenda e eventos', ['consultar_agenda', 'gerenciar_eventos']],
];

function portalValidarConcessoesColaboradores(dados) {
  const falhar = () => { throw Error('Resposta de permissões inválida. Atualize o cadastro.'); };
  const codigos = gruposPermissoesColaboradores.flatMap(([, lista]) => lista);
  if (!dados || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(dados.revisao) ||
      !Array.isArray(dados.catalogo) || !Array.isArray(dados.lojas) || !Array.isArray(dados.concessoes)) falhar();
  if (dados.catalogo.length !== codigos.length ||
      new Set(dados.catalogo.map(c => c?.codigo)).size !== codigos.length ||
      dados.catalogo.some(c => !c || !codigos.includes(c.codigo) || typeof c.descricao !== 'string' ||
        typeof c.sensivel !== 'boolean' || !Array.isArray(c.dependencias) ||
        c.dependencias.some(a => !codigos.includes(a) || a === c.codigo))) falhar();
  if (dados.lojas.some(l => !l || typeof l.id !== 'string' || !l.id ||
      typeof l.rotulo !== 'string' || !l.rotulo) ||
      new Set(dados.lojas.map(l => l.id)).size !== dados.lojas.length) falhar();
  if (dados.concessoes.some(g => !g || !codigos.includes(g.codigo) ||
      !dados.lojas.some(l => l.id === g.loja_id)) ||
      new Set(dados.concessoes.map(g => JSON.stringify([g.loja_id, g.codigo]))).size !== dados.concessoes.length) falhar();
  for (const g of dados.concessoes) {
    const c = dados.catalogo.find(c => c.codigo === g.codigo);
    if (!c.dependencias.every(a => dados.concessoes.some(x => x.loja_id === g.loja_id && x.codigo === a))) falhar();
  }
  return dados;
}

// O modelo usa o mesmo contrato de validação, sem representar uma loja real.
function portalValidarModeloColaboradores(dados, idEsperado = null) {
  const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
  if (!dados || !uuid(dados.id) || (idEsperado && dados.id !== idEsperado) ||
      !uuid(dados.revisao_perfil) || typeof dados.nome !== 'string' || !dados.nome.trim() ||
      !Array.isArray(dados.acoes)) throw Error('Sugestão de perfil inválida.');
  portalValidarConcessoesColaboradores({
    revisao: dados.revisao, catalogo: dados.catalogo,
    lojas: [{ id: 'modelo', rotulo: 'Sugestão do perfil' }],
    concessoes: dados.acoes.map(codigo => ({ loja_id: 'modelo', codigo })),
  });
  return dados;
}

// Marcar acrescenta pré-requisitos; desmarcar retira dependentes, apenas no rascunho local.
function portalAlterarConcessaoColaborador(catalogo, selecionadas, codigo, habilitar) {
  const mapa = new Map(catalogo.map(c => [c.codigo, c]));
  if (!mapa.has(codigo)) throw Error('Permissão desconhecida.');
  const resultado = new Set(selecionadas);
  if (habilitar) {
    const incluir = a => {
      if (resultado.has(a)) return;
      resultado.add(a);
      for (const dep of mapa.get(a).dependencias) incluir(dep);
    };
    incluir(codigo);
  } else {
    resultado.delete(codigo);
    let mudou;
    do {
      mudou = false;
      for (const a of resultado) {
        if (mapa.get(a).dependencias.some(dep => !resultado.has(dep))) {
          resultado.delete(a);
          mudou = true;
        }
      }
    } while (mudou);
  }
  return [...resultado].sort();
}

function portalPodeConfigurarColaborador(conta) {
  return !!(conta?.auth_id && conta.ativo && !conta.propria &&
    conta.tipo_acesso === 'operacional' && ['atendimento', 'financeiro'].includes(conta.perfil) &&
    Array.isArray(conta.acoes) && !conta.acoes.includes('gerenciar_usuarios'));
}

function portalCriarGestaoPermissoesColaboradores({ post, sessao, podeEditar }) {
  const $ = id => document.getElementById(id);
  const dlg = $('colPermDialog');
  const loja = $('colPermLoja');
  const grupos = $('colPermGrupos');
  const msg = $('colPermMsg');
  let contexto = null;
  let dados = null;
  let selecionadas = [];
  let lojaAtual = '';
  let operando = false;
  let modelo = null;

  const originais = () => (dados?.concessoes || []).filter(g => g.loja_id === lojaAtual).map(g => g.codigo).sort();
  const alterado = () => JSON.stringify(originais()) !== JSON.stringify(selecionadas);
  const vigente = c => contexto === c && sessao() === c.token && podeEditar() && dlg.open;

  function limpar() {
    contexto = null;
    modelo = null;
    dados = null;
    selecionadas = [];
    lojaAtual = '';
    operando = false;
    grupos.replaceChildren();
    loja.replaceChildren();
    $('colPermPessoa').textContent = '';
    $('colPermResumo').textContent = '';
    msg.textContent = '';
    if (dlg.open) dlg.close();
  }

  function estado() {
    const habilitado = !!(contexto && dados && lojaAtual && podeEditar() && !operando);
    loja.disabled = operando || !dados || !dados.lojas.length;
    $('colPermSalvar').disabled = !habilitado || !alterado();
    $('colPermSugestao').hidden = contexto?.modo === 'modelo';
    $('colPermSugestao').disabled = !habilitado;
    $('colPermRecarregar').disabled = operando || !contexto || !podeEditar();
    $('colPermFechar').disabled = operando;
    grupos.querySelectorAll('input').forEach(el => { el.disabled = !habilitado; });
    $('colPermResumo').textContent = lojaAtual
      ? selecionadas.length + ' de ' + dados.catalogo.length + ' permissões selecionadas' + (contexto?.modo === 'modelo' ? ' no perfil' : ' nesta loja') +
        (alterado() ? ' · Alterações não salvas' : ' · Configuração salva') : '';
  }

  function montarGrupos() {
    grupos.replaceChildren();
    if (!dados || !lojaAtual) { estado(); return; }
    for (const [nome, codigos] of gruposPermissoesColaboradores) {
      const fs = document.createElement('fieldset');
      const legenda = document.createElement('legend');
      legenda.textContent = nome;
      fs.append(legenda);
      for (const codigo of codigos) {
        const item = dados.catalogo.find(c => c.codigo === codigo);
        const label = document.createElement('label');
        const check = document.createElement('input');
        const rotulo = document.createElement('span');
        label.className = 'acCheck';
        check.type = 'checkbox';
        check.checked = selecionadas.includes(codigo);
        check.value = codigo;
        rotulo.textContent = item.descricao + (item.sensivel ? ' (restrita)' : '');
        check.addEventListener('change', () => {
          selecionadas = portalAlterarConcessaoColaborador(dados.catalogo, selecionadas, codigo, check.checked);
          for (const el of grupos.querySelectorAll('input')) el.checked = selecionadas.includes(el.value);
          estado();
        });
        label.append(check, rotulo);
        fs.append(label);
      }
      grupos.append(fs);
    }
    estado();
  }

  function montar(resposta, preferida = '') {
    dados = portalValidarConcessoesColaboradores(resposta);
    loja.replaceChildren();
    for (const l of dados.lojas) {
      const quantidade = dados.concessoes.filter(g => g.loja_id === l.id).length;
      loja.add(new Option(l.rotulo + ' · ' + quantidade + ' permissões', l.id));
    }
    lojaAtual = dados.lojas.some(l => l.id === preferida) ? preferida : dados.lojas[0]?.id || '';
    loja.value = lojaAtual;
    selecionadas = originais();
    montarGrupos();
    msg.textContent = lojaAtual ? '' : 'Nenhuma loja elegível para esta conta. Confira o cadastro e os vínculos.';
  }

  function montarModelo(resposta, c) {
    modelo = portalValidarModeloColaboradores(resposta, c.id);
    montar({
      revisao: modelo.revisao, catalogo: modelo.catalogo,
      lojas: [{id:'modelo',rotulo:'Sugestão do perfil'}],
      concessoes: modelo.acoes.map(codigo => ({loja_id:'modelo',codigo})),
    }, 'modelo');
  }

  async function carregar(c, preferida = '') {
    dados = null;
    selecionadas = [];
    lojaAtual = '';
    grupos.replaceChildren();
    loja.replaceChildren();
    operando = true;
    estado();
    msg.textContent = 'Consultando permissões...';
    try {
      const { data } = c.modo === 'modelo'
        ? await post('/rest/v1/rpc/bigmais_exp_colaboradores_modelo_listar_v1', { p_modelo: c.id }, true)
        : await post('/rest/v1/rpc/bigmais_exp_colaboradores_admin_listar_v1', { p_alvo: c.id }, true);
      if (vigente(c)) {
        if (c.modo === 'modelo') montarModelo(data, c);
        else montar(data, preferida);
      }
    } catch (err) {
      if (vigente(c)) msg.textContent = err.message || 'Não foi possível consultar as permissões.';
    } finally {
      if (contexto === c) { operando = false; estado(); }
    }
  }

  function fechar() {
    if (operando) return;
    if (alterado() && !confirm('Descartar as alterações não salvas?')) return;
    limpar();
  }

  loja.addEventListener('change', () => {
    const proxima = loja.value;
    if (alterado() && !confirm('Descartar as alterações não salvas da loja anterior?')) {
      loja.value = lojaAtual;
      return;
    }
    lojaAtual = proxima;
    selecionadas = originais();
    montarGrupos();
    msg.textContent = '';
  });
  $('colPermFechar').onclick = fechar;
  dlg.addEventListener('cancel', e => { e.preventDefault(); fechar(); });
  dlg.addEventListener('close', () => { if (!dlg.open && contexto) limpar(); });
  $('colPermRecarregar').onclick = () => {
    if (!contexto || operando || !podeEditar()) return;
    if (alterado() && !confirm('Descartar o rascunho e consultar novamente?')) return;
    carregar(contexto, lojaAtual);
  };
  $('colPermSugestao').onclick = async () => {
    const c = contexto;
    if (!c || c.modo === 'modelo' || !vigente(c) || operando || !dados || !lojaAtual) return;
    operando = true;
    estado();
    try {
      const { data } = await post('/rest/v1/rpc/bigmais_exp_colaboradores_sugestao_conta_v1', { p_alvo: c.id }, true);
      if (!vigente(c)) return;
      if (!data) { msg.textContent = 'Sem perfil ativo e atualizado vinculado à conta.'; return; }
      const sugestao = portalValidarModeloColaboradores(data);
      if (!sugestao.acoes.length) { msg.textContent = 'O perfil não possui permissões funcionais sugeridas.'; return; }
      const novas = [...new Set([...selecionadas, ...sugestao.acoes])].sort();
      const acrescentar = novas.filter(a => !selecionadas.includes(a));
      if (!acrescentar.length) { msg.textContent = 'As permissões sugeridas já estão selecionadas.'; return; }
      if (!confirm('Acrescentar ' + acrescentar.length + ' permissões sugeridas pelo perfil ' + sugestao.nome +
        ' ao rascunho desta loja? Nenhuma concessão será gravada agora.')) return;
      selecionadas = novas;
      montarGrupos();
      msg.textContent = 'Sugestão acrescentada ao rascunho. Revise e salve esta loja para conceder.';
    } catch (err) {
      if (vigente(c)) msg.textContent = err.message || 'Não foi possível consultar a sugestão.';
    } finally {
      if (contexto === c) { operando = false; estado(); }
    }
  };

  $('colPermForm').onsubmit = async e => {
    e.preventDefault();
    const c = contexto;
    if (!c || !vigente(c) || operando || !dados || !lojaAtual || !alterado()) return;
    const antes = originais();
    const concedidas = selecionadas.filter(a => !antes.includes(a));
    const revogadas = antes.filter(a => !selecionadas.includes(a));
    const nomeLoja = dados.lojas.find(l => l.id === lojaAtual).rotulo;
    const confirmacao = c.modo === 'modelo'
      ? 'Salvar sugestão do perfil? Nenhuma conta terá suas permissões alteradas.'
      : 'Salvar permissões de colaboradores em ' + nomeLoja + '?\n' +
        concedidas.length + ' concessão(ões) e ' + revogadas.length + ' revogação(ões).';
    if (!confirm(confirmacao)) return;
    const atual = lojaAtual;
    operando = true;
    estado();
    msg.textContent = 'Salvando...';
    try {
      const { data } = c.modo === 'modelo'
        ? await post('/rest/v1/rpc/bigmais_exp_colaboradores_modelo_salvar_v1', {
            p_modelo: c.id, p_revisao_perfil: modelo.revisao_perfil,
            p_revisao: modelo.revisao, p_acoes: selecionadas.slice(),
          }, true)
        : await post('/rest/v1/rpc/bigmais_exp_colaboradores_admin_salvar_v1', {
            p_alvo: c.id, p_loja: atual, p_revisao: dados.revisao, p_acoes: selecionadas.slice(),
          }, true);
      if (!vigente(c)) return;
      if (c.modo === 'modelo') {
        montarModelo(data, c);
        msg.textContent = 'Sugestão salva. Nenhuma conta foi alterada.';
      } else {
        montar(data, atual);
        msg.textContent = 'Permissões desta loja salvas. A ficha continua aberta.';
      }
    } catch (err) {
      if (!vigente(c)) return;
      // Não repetir uma gravação incerta; consultar a versão persistida antes de tentar de novo.
      dados = null;
      selecionadas = [];
      lojaAtual = '';
      grupos.replaceChildren();
      loja.replaceChildren();
      msg.textContent = (err.message || 'Não foi possível confirmar a gravação.') + ' Use Atualizar para conferir a configuração.';
    } finally {
      if (contexto === c) { operando = false; estado(); }
    }
  };

  async function abrir(conta) {
    if (!podeEditar() || !sessao() || !portalPodeConfigurarColaborador(conta) || dlg.open) return;
    const c = { id: conta.auth_id, token: sessao(), modo: 'conta' };
    contexto = c;
    configurarModo(false);
    $('colPermPessoa').textContent = conta.nome;
    dlg.showModal();
    await carregar(c);
  }

  function configurarModo(perfil) {
    $('colPermTitulo').textContent = perfil ? 'Permissões sugeridas do perfil' : 'Permissões de colaboradores por loja';
    $('colPermLojaWrap').hidden = perfil;
    $('colPermOrientacao').textContent = perfil
      ? 'Defina as permissões sugeridas. Salvar não concede nem revoga acessos existentes.'
      : 'As permissões são independentes por loja. Ao selecionar uma ação, seus pré-requisitos são incluídos; ao retirar um pré-requisito, as ações dependentes também são retiradas.';
    $('colPermSalvar').textContent = perfil ? 'Salvar sugestão' : 'Salvar esta loja';
  }

  async function abrirModelo(perfil) {
    if (!podeEditar() || !sessao() || !perfil?.id || !perfil.ativo || dlg.open) return;
    const c = {id: perfil.id, token: sessao(), modo: 'modelo'};
    contexto = c;
    configurarModo(true);
    $('colPermPessoa').textContent = perfil.nome;
    dlg.showModal();
    await carregar(c);
  }
  return { abrir, abrirModelo, limpar };
}
