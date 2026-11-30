// =========================================================================
// EDIÇÃO DE ESTORNO (EST NÃO FINALIZADO) — COM TROCA DE DEV VINCULADA
// =========================================================================

function mascaraMoedaPainel(input) {
  portalMascaraMoeda(input, false);
}

function converterMoedaPainelParaFloat(textoMoeda) {
  return portalConverterMoedaParaFloat(textoMoeda);
}

function popularSelectDevEdicaoEstorno(protocoloEstornoAtual, protocoloDevAtual) {
  const select = document.getElementById("edit-est-dev-select");
  select.innerHTML = `<option value="">-- Selecione a DEV concluída --</option>`;

  const devsDisponiveis = cacheSolicitacoes.filter((s) => {
    if (s.tipo !== "DEV") return false;
    if (s.protocolo === protocoloDevAtual) return true;
    if (s.status !== "Concluída") return false;
    const estAtivo = obterEstornoVinculado(s.protocolo, protocoloEstornoAtual);
    return !estAtivo;
  });

  devsDisponiveis
    .slice()
    .reverse()
    .forEach((dev) => {
      const opt = document.createElement("option");
      opt.value = dev.protocolo;
      opt.textContent = `${dev.protocolo} — Pedido #${dev.numeroPedido} (${dev.cliente.nome})`;
      select.appendChild(opt);
    });

  select.value = protocoloDevAtual || "";
}

function aoTrocarDevNaEdicaoEstorno() {
  const select = document.getElementById("edit-est-dev-select");
  const novaDevProto = select.value;

  if (novaDevProto === devAnteriorEdicaoEstorno) return;

  document.getElementById("edit-est-loja").value = "Loja 8 - Vila Isa";
  document.getElementById("edit-est-nome").value = "";
  document.getElementById("edit-est-cpf").value = "";
  document.getElementById("edit-est-seq").value = "";
  document.getElementById("edit-est-telefone").value = "";
  document.getElementById("edit-est-pedido").value = "";
  document.getElementById("edit-est-nf-pedido").value = "";
  document.getElementById("edit-est-nf-dev").value = "";
  document.getElementById("edit-est-valor-pedido").value = "";
  document.getElementById("edit-est-valor-devolvido").value = "";
  document.getElementById("edit-est-pagamento").value = "Crédito";
  document.getElementById("edit-est-motivo").value = "";
  document.getElementById("edit-est-observacao").value = "";

  devAnteriorEdicaoEstorno = novaDevProto;

  if (!novaDevProto) return;

  const dev = cacheSolicitacoes.find((s) => s.protocolo === novaDevProto);
  if (!dev) return;

  if (dev.loja) document.getElementById("edit-est-loja").value = dev.loja;
  document.getElementById("edit-est-nome").value = dev.cliente?.nome || "";
  document.getElementById("edit-est-cpf").value = dev.cliente?.cpf || "";
  document.getElementById("edit-est-telefone").value =
    dev.cliente?.telefone || "";
  document.getElementById("edit-est-pedido").value = dev.numeroPedido || "";
  document.getElementById("edit-est-motivo").value =
    dev.compraInteira && (!dev.produtos || dev.produtos.length === 0)
      ? "Devolução da compra inteira"
      : dev.motivo || "";

  const resumoItens =
    dev.compraInteira && (!dev.produtos || dev.produtos.length === 0)
      ? "Devolução da compra inteira."
      : (dev.produtos || [])
          .map((p) => `${p.quantidade}${p.unidade} x ${p.descricao}`)
          .join(", ");

  if (resumoItens) {
    document.getElementById("edit-est-observacao").value =
      `Itens devolvidos: ${resumoItens}`;
  }
}

function abrirModalEdicaoEstorno(protocolo) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (!sol) return;

  if (sol.status === "Concluída" || sol.status === "Cancelada") {
    alert(
      "Solicitações de estorno concluídas ou canceladas não podem ser editadas."
    );
    return;
  }

  protocoloEstornoEmEdicao = protocolo;
  devAnteriorEdicaoEstorno = sol.protocoloDevolucao || "";

  document.getElementById("edit-est-titulo").textContent =
    `Editar Solicitação de Estorno - ${sol.protocolo}`;

  popularSelectDevEdicaoEstorno(sol.protocolo, sol.protocoloDevolucao || "");

  document.getElementById("edit-est-loja").value =
    sol.loja || "Loja 8 - Vila Isa";
  document.getElementById("edit-est-solicitante").value = sol.solicitante || "";

  document.getElementById("edit-est-nome").value = sol.cliente?.nome || "";
  document.getElementById("edit-est-cpf").value = sol.cliente?.cpf || "";
  document.getElementById("edit-est-seq").value = sol.sequenciaCliente || "";
  document.getElementById("edit-est-telefone").value =
    sol.cliente?.telefone || "";

  document.getElementById("edit-est-pedido").value = sol.numeroPedido || "";
  document.getElementById("edit-est-nf-pedido").value = sol.nfPedido || "";
  document.getElementById("edit-est-nf-dev").value = sol.nfDevolucao || "";
  document.getElementById("edit-est-valor-pedido").value =
    sol.valorPedido || "";
  document.getElementById("edit-est-valor-devolvido").value =
    sol.valorDevolvido || sol.valorEstorno || "";

  const selectPag = document.getElementById("edit-est-pagamento");
  const opcoesPag = Array.from(selectPag.options).map((o) => o.value);
  selectPag.value = opcoesPag.includes(sol.formaPagamento)
    ? sol.formaPagamento
    : "Crédito";

  document.getElementById("edit-est-motivo").value = sol.motivo || "";
  document.getElementById("edit-est-observacao").value = sol.observacao || "";

  document.getElementById("modal-edicao-estorno").showModal();
}

async function salvarEdicaoEstorno() {
  const protocoloDevolucao = document
    .getElementById("edit-est-dev-select")
    .value.trim();

  if (!protocoloDevolucao) {
    alert("Selecione obrigatoriamente uma Devolução Concluída (DEV).");
    document.getElementById("edit-est-dev-select").focus();
    return;
  }

  const conflitoEst = obterEstornoVinculado(
    protocoloDevolucao,
    protocoloEstornoEmEdicao
  );
  if (conflitoEst) {
    alert(
      `A devolução ${protocoloDevolucao} já está vinculada ao estorno ${conflitoEst.protocolo}. Selecione outra DEV livre.`
    );
    return;
  }

  const loja = document.getElementById("edit-est-loja").value;
  const solicitante = document
    .getElementById("edit-est-solicitante")
    .value.trim();
  const nome = document.getElementById("edit-est-nome").value.trim();
  const cpf = document.getElementById("edit-est-cpf").value.trim();
  const sequenciaCliente = document
    .getElementById("edit-est-seq")
    .value.trim();
  const telefone = document.getElementById("edit-est-telefone").value.trim();

  const numeroPedido = document
    .getElementById("edit-est-pedido")
    .value.trim()
    .replace(/^#+/, "");
  const nfPedido = document.getElementById("edit-est-nf-pedido").value.trim();
  const nfDevolucao = document.getElementById("edit-est-nf-dev").value.trim();
  const valorPedido = document
    .getElementById("edit-est-valor-pedido")
    .value.trim();
  const valorDevolvido = document
    .getElementById("edit-est-valor-devolvido")
    .value.trim();
  const formaPagamento = document.getElementById("edit-est-pagamento").value;
  const motivo = document.getElementById("edit-est-motivo").value.trim();
  const observacao = document
    .getElementById("edit-est-observacao")
    .value.trim();

  if (
    !solicitante ||
    !nome ||
    !cpf ||
    !sequenciaCliente ||
    !telefone ||
    !numeroPedido ||
    !nfPedido ||
    !nfDevolucao ||
    !valorPedido ||
    !valorDevolvido ||
    !motivo
  ) {
    alert(
      "Preencha todos os campos obrigatórios (incluindo Nota Fiscal da Devolução) antes de salvar."
    );
    return;
  }

  const numPedido = converterMoedaPainelParaFloat(valorPedido);
  const numDevolvido = converterMoedaPainelParaFloat(valorDevolvido);

  if (numPedido <= 0 || numDevolvido <= 0) {
    alert("Informe valores monetários válidos maiores que R$ 0,00.");
    return;
  }

  if (numDevolvido > numPedido) {
    alert("O Valor Devolvido não pode ser maior que o Valor do Pedido.");
    return;
  }

  const botao = document.getElementById("btn-salvar-edicao-estorno");
  botao.disabled = true;
  botao.textContent = "Salvando Alterações...";

  const dadosEditados = {
    tipo: "EST",
    loja,
    solicitante,
    protocoloDevolucao,
    numeroPedido,
    sequenciaCliente,
    nfPedido,
    nfDevolucao,
    valorPedido,
    valorDevolvido,
    valorEstorno: valorDevolvido,
    formaPagamento,
    motivo,
    observacao,
    cliente: { nome, cpf, telefone },
    endereco: {
      rua: `VINCULADO À DEVOLUÇÃO ${protocoloDevolucao}`,
      cep: "",
      numero: "",
      bairro: "",
      cidade: "",
      estado: "",
      complemento: "",
    },
  };

  try {
    const resposta = await portalFetchApi(URL_API_PLANILHA, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        acao: "editar",
        protocoloOriginal: protocoloEstornoEmEdicao,
        dados: dadosEditados,
      }),
    });

    const resultado = await resposta.json();
    if (resultado.sucesso) {
      const indice = cacheSolicitacoes.findIndex(
        (s) => s.protocolo === protocoloEstornoEmEdicao
      );
      if (indice !== -1) {
        cacheSolicitacoes[indice] = resultado.dadosAtualizados;
      }

      document.getElementById("modal-edicao-estorno").close();
      renderizarTabela(false);
      alert(
        `Estorno ${resultado.dadosAtualizados.protocolo} atualizado com sucesso!`
      );
    } else {
      alert("Erro ao editar estorno na planilha: " + resultado.erro);
    }
  } catch (erro) {
    alert("Falha de conexão ao tentar salvar as alterações do estorno.");
  } finally {
    botao.disabled = false;
    botao.textContent = "Salvar Alterações";
  }
}

