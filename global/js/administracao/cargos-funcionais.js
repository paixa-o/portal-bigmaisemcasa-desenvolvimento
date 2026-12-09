// Catálogo funcional: separado dos perfis e permissões de acesso.
function portalCriarGestaoCargos({ post, sessao, podeEditar, atualizarFuncionarios }) {
  let cargos = [];
  let operando = false;
  const $ = id => document.getElementById(id);
  const dlg = $('cargosFuncionaisDialog');
  const select = $('cargoCatalogoSelecionado');
  const nome = $('cargoCatalogoNome');
  const descricao = $('cargoCatalogoDescricao');
  const mensagem = $('cargoCatalogoMsg');
  const salvar = $('cargoCatalogoSalvar');

  function validar(lista) {
    if (!Array.isArray(lista) || lista.some(c => !c || typeof c.id !== 'string' ||
        typeof c.nome !== 'string' || !c.nome.trim() || typeof c.descricao !== 'string' ||
        typeof c.revisao !== 'string') || new Set(lista.map(c => c.id)).size !== lista.length) {
      throw Error('Catálogo de cargos inválido.');
    }
    return lista;
  }

  async function carregar() {
    const t = sessao();
    if (!t) throw Error('Sessão indisponível.');
    const { data } = await post('/rest/v1/rpc/bigmais_exp_listar_cargos_funcionais_v1', {}, true);
    if (t !== sessao()) throw Error('Sessão alterada.');
    cargos = validar(data);
    return cargos;
  }

  function limpar() {
    cargos = [];
    if (dlg.open) dlg.close();
    select.replaceChildren(new Option('Novo cargo', ''));
    nome.value = '';
    descricao.value = '';
    mensagem.textContent = '';
  }

  function descrever(campo, id) {
    const c = cargos.find(c => c.nome === campo.value);
    $(id).textContent = c ? (c.descricao || 'Descrição ainda não cadastrada.') :
      campo.value ? 'Cargo anterior — confira a padronização.' : 'Selecione um cargo cadastrado.';
  }

  function preencher(id, valor = '') {
    const campo = $(id);
    campo.replaceChildren(new Option('Selecione o cargo', ''));
    for (const c of cargos) campo.add(new Option(c.nome, c.nome));
    if (valor && !cargos.some(c => c.nome === valor)) campo.add(new Option(valor, valor));
    campo.value = valor;
    descrever(campo, id + 'Descricao');
  }

  for (const id of ['conta48Cargo', 'func48Cargo']) {
    $(id).addEventListener('change', () => descrever($(id), id + 'Descricao'));
  }

  function montar(valor = '') {
    select.replaceChildren(new Option('Novo cargo', ''));
    for (const c of cargos) select.add(new Option(c.nome, c.id));
    select.value = valor;
    const atual = cargos.find(c => c.id === select.value);
    nome.value = atual?.nome || '';
    descricao.value = atual?.descricao || '';
  }

  function estado(v) {
    operando = v;
    select.disabled = v;
    nome.disabled = v;
    descricao.disabled = v;
    salvar.disabled = v;
    $('cargoCatalogoFechar').disabled = v;
  }

  $('cargoCatalogoFechar').onclick = () => { if (!operando) dlg.close(); };
  dlg.addEventListener('cancel', e => { if (operando) e.preventDefault(); });
  select.onchange = () => { mensagem.textContent = ''; montar(select.value); };

  $('cargosFuncionaisAbrir').onclick = async () => {
    if (!podeEditar() || operando) return;
    const t = sessao();
    mensagem.textContent = 'Consultando catálogo...';
    dlg.showModal();
    estado(true);
    try {
      await carregar();
      if (t !== sessao() || !podeEditar()) return;
      montar();
      mensagem.textContent = '';
    } catch (err) {
      mensagem.textContent = err.message;
      montar();
    } finally {
      estado(false);
    }
  };

  $('cargoCatalogoForm').onsubmit = async e => {
    e.preventDefault();
    if (!podeEditar() || operando) return;
    const t = sessao();
    const atual = cargos.find(c => c.id === select.value);
    if (atual && atual.nome !== nome.value.trim() &&
        !confirm('Alterar o nome em todos os cadastros funcionais vinculados?')) return;
    estado(true);
    mensagem.textContent = 'Salvando...';
    try {
      const { data } = await post('/rest/v1/rpc/bigmais_exp_salvar_cargo_funcional_v1', {
        p_id: atual?.id || null,
        p_revisao: atual?.revisao || null,
        p_nome: nome.value.trim(),
        p_descricao: descricao.value.trim(),
      }, true);
      if (t !== sessao()) return;
      await carregar();
      montar(data.id);
      mensagem.textContent = 'Cargo salvo. Atualizando cadastros vinculados...';
      const atualizado = await atualizarFuncionarios();
      if (t === sessao()) mensagem.textContent = atualizado
        ? 'Cargo salvo e cadastros atualizados.'
        : 'Cargo salvo. Atualize a lista de funcionários para consultar as alterações.';
    } catch (err) {
      if (t === sessao()) mensagem.textContent = err.message;
    } finally {
      estado(false);
    }
  };

  return { carregar, limpar, preencher, listar: () => cargos.map(c => ({ ...c })) };
}
