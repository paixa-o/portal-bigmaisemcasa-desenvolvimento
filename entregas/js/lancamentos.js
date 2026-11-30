function atualizarPreviaComissao() {
  const idEntregador = document.getElementById("entrega-entregador").value;
  const qtd = parseInt(document.getElementById("entrega-quantidade").value || "0", 10);
  const campoPrevia = document.getElementById("entrega-previa-comissao");

  const entregador = entregadores.find((e) => e.id === idEntregador);
  if (!entregador || qtd <= 0) {
    campoPrevia.value = formatarMoedaBR(0);
    return;
  }

  campoPrevia.value = formatarMoedaBR(entregador.tarifa * qtd);
}

async function salvarLancamentoEntrega(evento) {
  if (evento) evento.preventDefault();

  const data = document.getElementById("entrega-data").value;
  const loja = document.getElementById("entrega-loja").value;
  const idEntregador = document.getElementById("entrega-entregador").value;
  const quantidade = parseInt(
    document.getElementById("entrega-quantidade").value || "0",
    10
  );
  const observacao = document.getElementById("entrega-observacao").value.trim();
  const sessao = typeof obterSessaoAtual === "function" ? obterSessaoAtual() : null;
  const lancadoPor =
    (sessao && sessao.nome) ||
    document.getElementById("entrega-lancado-por").value.trim() ||
    "Não identificado";
  const btnLancar = document.getElementById("btn-lancar-entrega");

  const entregador = entregadores.find((e) => e.id === idEntregador);
  if (!entregador) {
    alert("Selecione um entregador da lista antes de lançar.");
    const inputBusca = document.getElementById("busca-entregador-lancamento");
    if (inputBusca) {
      inputBusca.focus();
      abrirListaLancamento();
    }
    return;
  }

  if (!data || !loja || quantidade <= 0) {
    alert("Preencha data, loja e uma quantidade de entregas maior que zero.");
    return;
  }

  const valorComissao = Number((entregador.tarifa * quantidade).toFixed(2));
  const novoLancamento = {
    id: "LANC-" + Date.now(),
    data,
    loja,
    entregadorId: entregador.id,
    entregadorNome: entregador.nome,
    entregadorChapa: entregador.chapa,
    funcao: entregador.funcao,
    tarifaUnitaria: entregador.tarifa,
    quantidade,
    valorComissao,
    observacao,
    lancadoPor,
  };

  if (btnLancar) {
    btnLancar.disabled = true;
    btnLancar.textContent = "Lançando...";
  }

  lancamentosEntregas.push(novoLancamento);
  salvarDadosLocais();

  document.getElementById("entrega-quantidade").value = "";
  document.getElementById("entrega-observacao").value = "";
  document.getElementById("entrega-previa-comissao").value = formatarMoedaBR(0);
  document.getElementById("entrega-entregador").value = "";
  document.getElementById("busca-entregador-lancamento").value = "";
  atualizarResumoEntregadorLancamento(null);

  const elInicio = document.getElementById("filtro-data-inicio");
  const elFim = document.getElementById("filtro-data-fim");
  if (elInicio && (!elInicio.value || data < elInicio.value)) {
    elInicio.value = data;
  }
  if (elFim && (!elFim.value || data > elFim.value)) {
    elFim.value = data;
  }

  preencherOperadorLogado();

  paginaHistorico = 1;
  renderizarTudo();

  try {
    atualizarStatusBanco("carregando", "Banco: gravando lançamento...");
    const resp = await enviarRequisicaoBanco({
      acao: "salvarLancamentoEntrega",
      lancamento: novoLancamento,
    });
    if (resp && resp.sucesso === false) {
      throw new Error(resp.erro || "Erro ao gravar lançamento no banco.");
    }
    atualizarStatusBanco("ok", "Banco: lançamento gravado");
  } catch (e) {
    console.warn("Erro ao gravar lançamento no banco:", e);
    atualizarStatusBanco("erro", "Banco: erro ao gravar (mantido local)");
  } finally {
    if (btnLancar) {
      btnLancar.disabled = false;
      btnLancar.textContent = "+ Lançar Entregas";
    }
  }
}

async function excluirLancamentoEntrega(idLancamento) {
  if (!confirm("Deseja remover este lançamento de entregas?")) return;

  lancamentosEntregas = lancamentosEntregas.filter((l) => l.id !== idLancamento);
  salvarDadosLocais();
  renderizarTudo();

  try {
    atualizarStatusBanco("carregando", "Banco: removendo registro...");
    const resp = await enviarRequisicaoBanco({
      acao: "excluirLancamentoEntrega",
      id: idLancamento,
    });
    if (resp && resp.sucesso === false) {
      throw new Error(resp.erro || "Erro ao excluir registro no banco.");
    }
    atualizarStatusBanco("ok", "Banco: registro removido");
  } catch (e) {
    console.warn("Erro ao remover lançamento no banco:", e);
    atualizarStatusBanco("erro", "Banco: erro ao remover no servidor");
  }
}

