function atualizarPreviaEdicaoLancamento() {
  const tarifa = moedaParaNumero(
    document.getElementById("edit-lanc-tarifa").value
  );
  const qtd = parseInt(
    document.getElementById("edit-lanc-quantidade").value || "0",
    10
  );
  const total = tarifa > 0 && qtd > 0 ? tarifa * qtd : 0;
  document.getElementById("edit-lanc-comissao").value = formatarMoedaBR(total);
}

function abrirModalEditarLancamento(idLancamento) {
  const lanc = lancamentosEntregas.find((l) => l.id === idLancamento);
  const modal = document.getElementById("modal-editar-lancamento");
  if (!lanc || !modal) return;

  document.getElementById("edit-lanc-id").value = lanc.id;
  document.getElementById("edit-lanc-data").value = lanc.data || "";
  document.getElementById("edit-lanc-loja").value =
    lanc.loja || "Loja 8 - Vila Isa";
  document.getElementById("edit-lanc-quantidade").value = lanc.quantidade || 1;
  document.getElementById("edit-lanc-observacao").value = lanc.observacao || "";

  let entVinculado = entregadores.find((e) => e.id === lanc.entregadorId);
  if (!entVinculado && lanc.entregadorChapa) {
    entVinculado = entregadores.find(
      (e) =>
        e.chapa &&
        e.chapa.trim().toLowerCase() ===
          lanc.entregadorChapa.trim().toLowerCase()
    );
  }
  if (!entVinculado && lanc.entregadorNome) {
    entVinculado = entregadores.find(
      (e) =>
        normalizarTextoBusca(e.nome) ===
        normalizarTextoBusca(lanc.entregadorNome)
    );
  }

  const tarifaBase =
    (entVinculado && entVinculado.tarifa > 0
      ? entVinculado.tarifa
      : lanc.tarifaUnitaria) || 0;

  document.getElementById("edit-lanc-tarifa").value =
    formatarMoedaBR(tarifaBase);

  if (entVinculado) {
    document.getElementById("edit-lanc-entregador-id").value = entVinculado.id;
    document.getElementById("busca-entregador-edicao").value =
      `${entVinculado.nome} (${entVinculado.funcao} • CHAPA ${entVinculado.chapa || "-"})`;
    atualizarResumoEdicaoLanc(entVinculado);
  } else {
    document.getElementById("edit-lanc-entregador-id").value =
      lanc.entregadorId || "";
    document.getElementById("busca-entregador-edicao").value =
      lanc.entregadorNome || "";
    atualizarResumoEdicaoLanc(null, lanc);
  }

  atualizarPreviaEdicaoLancamento();
  fecharListaEdicaoLanc();
  modal.classList.add("ativo");
}

function fecharModalEditarLancamento() {
  const modal = document.getElementById("modal-editar-lancamento");
  fecharListaEdicaoLanc();
  if (modal) modal.classList.remove("ativo");
}

async function salvarEdicaoLancamento(evento) {
  if (evento) evento.preventDefault();

  const idLanc = document.getElementById("edit-lanc-id").value.trim();
  const idx = lancamentosEntregas.findIndex((l) => l.id === idLanc);
  if (idx === -1) return;

  const original = lancamentosEntregas[idx];
  const entId = document.getElementById("edit-lanc-entregador-id").value.trim();
  const entCadastro = entregadores.find((e) => e.id === entId);

  const data = document.getElementById("edit-lanc-data").value;
  const loja = document.getElementById("edit-lanc-loja").value;
  const quantidade = parseInt(
    document.getElementById("edit-lanc-quantidade").value || "0",
    10
  );
  const tarifaUnitaria = moedaParaNumero(
    document.getElementById("edit-lanc-tarifa").value
  );
  const observacao = document.getElementById("edit-lanc-observacao").value.trim();
  const btnSalvar = document.getElementById("btn-salvar-edicao-lancamento");

  if (!data || !loja || quantidade <= 0 || tarifaUnitaria <= 0) {
    alert("Verifique data, loja, quantidade e tarifa antes de salvar.");
    return;
  }

  const valorComissao = Number((tarifaUnitaria * quantidade).toFixed(2));
  const atualizado = {
    ...original,
    data,
    loja,
    entregadorId: entCadastro ? entCadastro.id : original.entregadorId,
    entregadorNome: entCadastro ? entCadastro.nome : original.entregadorNome,
    entregadorChapa: entCadastro ? entCadastro.chapa : original.entregadorChapa,
    funcao: entCadastro ? entCadastro.funcao : original.funcao,
    tarifaUnitaria,
    quantidade,
    valorComissao,
    observacao,
  };

  if (btnSalvar) {
    btnSalvar.disabled = true;
    btnSalvar.textContent = "Salvando...";
  }

  lancamentosEntregas[idx] = atualizado;
  salvarDadosLocais();
  fecharModalEditarLancamento();
  renderizarTudo();

  try {
    atualizarStatusBanco("carregando", "Banco: atualizando lançamento...");
    const resp = await enviarRequisicaoBanco({
      acao: "salvarLancamentoEntrega",
      lancamento: atualizado,
    });
    if (resp && resp.sucesso === false) {
      throw new Error(resp.erro || "Erro ao atualizar lançamento no banco.");
    }
    atualizarStatusBanco("ok", "Banco: lançamento atualizado");
  } catch (e) {
    console.warn("Erro ao atualizar lançamento no banco:", e);
    atualizarStatusBanco("erro", "Banco: erro ao atualizar (mantido local)");
  } finally {
    if (btnSalvar) {
      btnSalvar.disabled = false;
      btnSalvar.textContent = "Salvar Alterações";
    }
  }
}

