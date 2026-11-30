// =========================================================================
// EDIÇÃO DE SOLICITAÇÃO EM ANDAMENTO (DEV / TRC)
// =========================================================================

function mascaraCPFPainel(input) {
  portalMascaraCPF(input, false);
}

function mascaraTelefonePainel(input) {
  portalMascaraTelefone(input, false);
}

function mascaraCEPPainel(input) {
  portalMascaraCEP(input, false);
}

async function buscarCEPEdicao(input) {
  if (document.getElementById("edit-entregue-loja").checked) return;
  const numeros = input.value.replace(/\D/g, "");
  if (numeros.length !== 8 || /^(\d)\1{7}$/.test(numeros)) return;

  try {
    const resposta = await fetch(`https://viacep.com.br/ws/${numeros}/json/`);
    const dados = await resposta.json();
    if (!dados.erro) {
      document.getElementById("edit-rua").value = dados.logradouro || "";
      document.getElementById("edit-bairro").value = dados.bairro || "";
      if (dados.localidade) {
        document.getElementById("edit-cidade").value = dados.localidade;
      }
      if (dados.uf) {
        document.getElementById("edit-estado").value = dados.uf;
      }
    }
  } catch (erro) {}
}

function alternarEntregueEmLojaEdicao() {
  const marcado = document.getElementById("edit-entregue-loja").checked;
  const idsEndereco = [
    "edit-cep",
    "edit-rua",
    "edit-numero",
    "edit-bairro",
    "edit-cidade",
    "edit-estado",
    "edit-complemento",
  ];

  idsEndereco.forEach((id) => {
    const campo = document.getElementById(id);
    campo.disabled = marcado;
    if (marcado) {
      campo.value = "";
    }
  });

  if (!marcado) {
    if (!document.getElementById("edit-cidade").value) {
      document.getElementById("edit-cidade").value = "Governador Valadares";
    }
    if (!document.getElementById("edit-estado").value) {
      document.getElementById("edit-estado").value = "MG";
    }
  }
}

function alternarCompraInteiraEdicao() {
  const compraInteira = document.getElementById("edit-compra-inteira").checked;
  const aviso = document.getElementById("edit-aviso-compra-inteira");
  const blocoProdutos = document.getElementById("edit-bloco-produtos");

  if (compraInteira) {
    aviso.style.display = "block";
    blocoProdutos.style.display = "none";
  } else {
    aviso.style.display = "none";
    blocoProdutos.style.display = "block";
  }
}

function abrirModalEdicao(protocolo) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (!sol) return;

  if (sol.tipo === "DEV" && obterEstornoVinculado(sol.protocolo)) {
    alert(
      "Esta devolução está vinculada a um estorno ativo e não pode ser editada. Cancele o estorno primeiro caso precise alterá-la."
    );
    return;
  }

  protocoloEmEdicao = protocolo;
  itensEmEdicao = JSON.parse(JSON.stringify(sol.produtos || []));
  ultimoCodigoEdicao = "";

  document.getElementById("edicao-titulo").textContent =
    `Editar Solicitação - ${sol.protocolo}`;

  document.getElementById("edit-tipo").value =
    sol.tipo === "TRC" ? "TRC" : "DEV";
  document.getElementById("edit-loja").value = sol.loja || "Loja 8 - Vila Isa";
  document.getElementById("edit-solicitante").value = sol.solicitante || "";
  document.getElementById("edit-pedido").value = sol.numeroPedido || "";

  document.getElementById("edit-nome").value = sol.cliente.nome || "";
  document.getElementById("edit-cpf").value = sol.cliente.cpf || "";
  document.getElementById("edit-telefone").value = sol.cliente.telefone || "";

  const entregueEmLoja = Boolean(sol.entregueEmLoja);
  document.getElementById("edit-entregue-loja").checked = entregueEmLoja;

  document.getElementById("edit-cep").value = sol.endereco?.cep || "";
  document.getElementById("edit-rua").value = sol.endereco?.rua || "";
  document.getElementById("edit-numero").value = sol.endereco?.numero || "";
  document.getElementById("edit-bairro").value = sol.endereco?.bairro || "";
  document.getElementById("edit-cidade").value =
    sol.endereco?.cidade || "Governador Valadares";
  document.getElementById("edit-estado").value = sol.endereco?.estado || "MG";
  document.getElementById("edit-complemento").value =
    sol.endereco?.complemento || "";

  alternarEntregueEmLojaEdicao();

  document.getElementById("edit-motivo").value = sol.motivo || "";
  document.getElementById("edit-observacao").value = sol.observacao || "";

  const compraInteira = Boolean(sol.compraInteira);
  document.getElementById("edit-compra-inteira").checked = compraInteira;
  alternarCompraInteiraEdicao();

  document.getElementById("edit-prod-sku").value = "";
  document.getElementById("edit-prod-ean").value = "";
  document.getElementById("edit-prod-descricao").value = "";
  document.getElementById("edit-prod-unidade").value = "Un";
  document.getElementById("edit-prod-quantidade").value = "";

  renderizarItensEdicao();
  document.getElementById("modal-edicao").showModal();
}

function renderizarItensEdicao() {
  const container = document.getElementById("lista-itens-edicao");

  if (itensEmEdicao.length === 0) {
    container.innerHTML =
      "<p style='color: #d32f2f; font-size: 13px; font-weight: 600;'>Nenhum item na solicitação. Adicione ao menos 1 produto abaixo ou marque 'Compra Inteira'.</p>";
    return;
  }

  container.innerHTML = "";
  itensEmEdicao.forEach((item, index) => {
    container.innerHTML += `
      <div class="item-lista-produto" style="gap: 10px;">
        <div style="flex: 1;">
          <strong>${item.descricao}</strong><br>
          <small style="color: #666;">SKU: ${item.sku} ${item.ean ? `| EAN: ${item.ean}` : ""}</small>
        </div>
        <div style="display: flex; align-items: center; gap: 6px;">
          <input
            type="text"
            value="${item.quantidade}"
            style="width: 85px; margin-bottom: 0; padding: 6px; text-align: right; font-weight: bold;"
            oninput="editarQuantidadeItemEdicao(${index}, this)"
          />
          <span style="font-size: 13px; font-weight: 600; min-width: 22px;">${item.unidade}</span>
          <button type="button" class="btn-remover" onclick="removerItemEdicao(${index})">Remover</button>
        </div>
      </div>
    `;
  });
}

function editarQuantidadeItemEdicao(index, input) {
  const unidade = itensEmEdicao[index].unidade;
  let apenasNumeros = input.value.replace(/\D/g, "");

  if (apenasNumeros === "") {
    input.value = "";
    itensEmEdicao[index].quantidade = "";
    return;
  }

  if (unidade === "Kg") {
    const formatado = (parseInt(apenasNumeros, 10) / 1000)
      .toFixed(3)
      .replace(".", ",");
    input.value = formatado;
    itensEmEdicao[index].quantidade = formatado;
  } else {
    const formatado = String(parseInt(apenasNumeros, 10));
    input.value = formatado;
    itensEmEdicao[index].quantidade = formatado;
  }
}

function removerItemEdicao(index) {
  itensEmEdicao.splice(index, 1);
  renderizarItensEdicao();
}

function mudarUnidadeEdicao() {
  const unidade = document.getElementById("edit-prod-unidade").value;
  const campoQtd = document.getElementById("edit-prod-quantidade");
  campoQtd.value = "";
  campoQtd.placeholder = unidade === "Kg" ? "0,000" : "0";
}

function formatarQuantidadeEdicao() {
  const unidade = document.getElementById("edit-prod-unidade").value;
  const campoQtd = document.getElementById("edit-prod-quantidade");
  let apenasNumeros = campoQtd.value.replace(/\D/g, "");

  if (apenasNumeros === "") {
    campoQtd.value = "";
    return;
  }

  if (unidade === "Kg") {
    campoQtd.value = (parseInt(apenasNumeros, 10) / 1000)
      .toFixed(3)
      .replace(".", ",");
  } else {
    campoQtd.value = parseInt(apenasNumeros, 10);
  }
}

function aoDigitarCodigoEdicao(tipo, input) {
  if (tipo === "EAN") {
    input.value = input.value.replace(/\D/g, "").slice(0, 13);
  } else {
    input.value = input.value.replace(/\D/g, "");
  }

  const codigoAtual = input.value.trim();

  if (
    ultimoCodigoEdicao !== "" &&
    `${tipo}:${codigoAtual}` !== ultimoCodigoEdicao
  ) {
    ultimoCodigoEdicao = "";
    if (tipo === "SKU") {
      document.getElementById("edit-prod-ean").value = "";
    } else {
      document.getElementById("edit-prod-sku").value = "";
    }
    document.getElementById("edit-prod-descricao").value = "";
    document.getElementById("edit-prod-descricao").placeholder =
      "Descrição do produto *";
    document.getElementById("edit-prod-unidade").value = "Un";
    mudarUnidadeEdicao();
  }
}

async function buscarProdutoEdicao(tipo) {
  const campoSku = document.getElementById("edit-prod-sku");
  const campoEan = document.getElementById("edit-prod-ean");
  const campoDesc = document.getElementById("edit-prod-descricao");
  const campoUnidade = document.getElementById("edit-prod-unidade");
  const campoQtd = document.getElementById("edit-prod-quantidade");

  const codigo =
    tipo === "SKU" ? campoSku.value.trim() : campoEan.value.trim();

  if (!codigo || `${tipo}:${codigo}` === ultimoCodigoEdicao) return;
  ultimoCodigoEdicao = `${tipo}:${codigo}`;

  campoDesc.value = "";
  campoDesc.placeholder = "Buscando produto...";

  try {
    const urlConsulta = `${URL_API_PLANILHA}?acao=buscarProduto&tipo=${tipo}&codigo=${encodeURIComponent(codigo)}`;
    const resposta = await portalFetchApi(urlConsulta);
    const dados = await resposta.json();

    const codigoAtualNoCampo =
      tipo === "SKU" ? campoSku.value.trim() : campoEan.value.trim();
    if (codigoAtualNoCampo !== codigo) return;

    if (dados.sucesso && dados.encontrado && dados.produto) {
      if (dados.produto.sku) campoSku.value = dados.produto.sku;
      if (dados.produto.ean) campoEan.value = dados.produto.ean;
      if (dados.produto.descricao) campoDesc.value = dados.produto.descricao;

      if (dados.produto.unidade) {
        campoUnidade.value = dados.produto.unidade;
        mudarUnidadeEdicao();
      }

      ultimoCodigoEdicao = `SKU:${campoSku.value.trim()}`;
      campoQtd.focus();
    } else {
      campoDesc.placeholder = "Não encontrado (digite manual) *";
    }
  } catch (erro) {
    campoDesc.placeholder = "Descrição do produto *";
  }
}

function adicionarItemEdicao() {
  const sku = document.getElementById("edit-prod-sku").value.trim();
  const ean = document.getElementById("edit-prod-ean").value.trim();
  const descricao = document.getElementById("edit-prod-descricao").value.trim();
  const unidade = document.getElementById("edit-prod-unidade").value;
  const quantidade = document.getElementById("edit-prod-quantidade").value.trim();

  if (
    !sku ||
    !descricao ||
    !quantidade ||
    quantidade === "0" ||
    quantidade === "0,000"
  ) {
    alert(
      "Informe ao menos SKU, Descrição e Quantidade válida para incluir o item!"
    );
    return;
  }

  const jaExiste = itensEmEdicao.some(
    (item) => item.sku === sku || (ean !== "" && item.ean === ean)
  );

  if (jaExiste) {
    alert(
      "Este produto (SKU ou EAN) já está na lista! Altere a quantidade diretamente no item listado acima."
    );
    return;
  }

  itensEmEdicao.push({ ean, sku, descricao, unidade, quantidade });

  document.getElementById("edit-prod-sku").value = "";
  document.getElementById("edit-prod-ean").value = "";
  document.getElementById("edit-prod-descricao").value = "";
  document.getElementById("edit-prod-unidade").value = "Un";
  document.getElementById("edit-prod-quantidade").value = "";
  ultimoCodigoEdicao = "";
  document.getElementById("edit-prod-sku").focus();

  renderizarItensEdicao();
}

async function salvarEdicaoSolicitacao() {
  const tipo = document.getElementById("edit-tipo").value;
  const loja = document.getElementById("edit-loja").value;
  const solicitante = document.getElementById("edit-solicitante").value.trim();
  const numeroPedido = document
    .getElementById("edit-pedido")
    .value.trim()
    .replace(/^#+/, "");

  const nome = document.getElementById("edit-nome").value.trim();
  const cpf = document.getElementById("edit-cpf").value.trim();
  const telefone = document.getElementById("edit-telefone").value.trim();

  const entregueEmLoja = document.getElementById("edit-entregue-loja").checked;
  const compraInteira = document.getElementById("edit-compra-inteira").checked;
  const cep = document.getElementById("edit-cep").value.trim();
  const rua = document.getElementById("edit-rua").value.trim();
  const numero = document.getElementById("edit-numero").value.trim();
  const bairro = document.getElementById("edit-bairro").value.trim();
  const cidade = document.getElementById("edit-cidade").value.trim();
  const estado = document.getElementById("edit-estado").value.trim();
  const complemento = document.getElementById("edit-complemento").value.trim();

  const motivo = document.getElementById("edit-motivo").value.trim();
  const observacao = document.getElementById("edit-observacao").value.trim();

  if (!solicitante || !numeroPedido || !nome || !cpf || !telefone || !motivo) {
    alert("Preencha todos os campos obrigatórios antes de salvar.");
    return;
  }

  if (
    !entregueEmLoja &&
    (!cep || !rua || !numero || !bairro || !cidade || !estado)
  ) {
    alert(
      "Preencha o endereço completo de coleta ou marque a opção 'Entregue em Loja'."
    );
    return;
  }

  if (!compraInteira) {
    const temItemInvalido = itensEmEdicao.some(
      (i) => !i.quantidade || i.quantidade === "0" || i.quantidade === "0,000"
    );

    if (itensEmEdicao.length === 0 || temItemInvalido) {
      alert(
        "A solicitação precisa ter ao menos 1 produto com quantidade maior que zero ou estar marcada como 'Compra Inteira'."
      );
      return;
    }
  }

  const botao = document.getElementById("btn-salvar-edicao");
  botao.disabled = true;
  botao.textContent = "Salvando Alterações...";

  const dadosEditados = {
    tipo,
    loja,
    solicitante,
    numeroPedido,
    motivo,
    observacao,
    entregueEmLoja,
    compraInteira,
    cliente: { nome, cpf, telefone },
    endereco: entregueEmLoja
      ? {
          cep: "",
          rua: "ENTREGUE EM LOJA",
          numero: "",
          bairro: "",
          cidade: "",
          estado: "",
          complemento: "",
        }
      : { cep, rua, numero, bairro, cidade, estado, complemento },
    produtos: compraInteira ? [] : [...itensEmEdicao],
  };

  try {
    const resposta = await portalFetchApi(URL_API_PLANILHA, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        acao: "editar",
        protocoloOriginal: protocoloEmEdicao,
        dados: dadosEditados,
      }),
    });

    const resultado = await resposta.json();
    if (resultado.sucesso) {
      const indice = cacheSolicitacoes.findIndex(
        (s) => s.protocolo === protocoloEmEdicao
      );
      if (indice !== -1) {
        cacheSolicitacoes[indice] = resultado.dadosAtualizados;
      }

      document.getElementById("modal-edicao").close();
      renderizarTabela(false);
      alert(
        `Solicitação ${resultado.dadosAtualizados.protocolo} atualizada com sucesso!`
      );
    } else {
      alert("Erro ao editar na planilha: " + resultado.erro);
    }
  } catch (erro) {
    alert("Falha de conexão ao tentar salvar as alterações.");
  } finally {
    botao.disabled = false;
    botao.textContent = "Salvar Alterações";
  }
}

