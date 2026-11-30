// =========================================================================
// MODAL DE CONFERÊNCIA DE ITENS RECEBIDOS
// =========================================================================

function abrirModalConferencia(protocolo) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (!sol) return;

  if (sol.tipo === "DEV" && obterEstornoVinculado(sol.protocolo)) {
    alert(
      "Esta devolução está vinculada a um estorno ativo e não pode ser alterada."
    );
    return;
  }

  protocoloEmConferencia = protocolo;
  itensEmConferencia = JSON.parse(JSON.stringify(sol.produtos || []));
  compraInteiraEmConferencia = Boolean(sol.compraInteira);
  ultimoCodigoConferencia = "";

  document.getElementById("conferencia-titulo").textContent =
    `Conferência de Itens Recolhidos - ${protocolo}`;

  document.getElementById("conferencia-subtitulo").textContent =
    compraInteiraEmConferencia
      ? "Esta solicitação está marcada como COMPRA INTEIRA. Você pode confirmar a conclusão diretamente ou incluir itens conferidos abaixo, se desejar."
      : "Confirme as quantidades efetivamente recebidas, remova itens não recolhidos ou inclua novos itens antes de concluir.";

  document.getElementById("conf-sku").value = "";
  document.getElementById("conf-ean").value = "";
  document.getElementById("conf-descricao").value = "";
  document.getElementById("conf-descricao").placeholder = "Descrição do produto *";
  document.getElementById("conf-unidade").value = "Un";
  document.getElementById("conf-quantidade").value = "";

  renderizarItensConferencia();
  document.getElementById("modal-conferencia").showModal();
  if (!compraInteiraEmConferencia) {
    document.getElementById("conf-sku").focus();
  }
}

function renderizarItensConferencia() {
  const container = document.getElementById("lista-itens-conferencia");

  if (itensEmConferencia.length === 0) {
    if (compraInteiraEmConferencia) {
      container.innerHTML =
        "<div class='aviso-compra-inteira'><strong>Compra Inteira:</strong> Conferência total do pedido. Clique em <strong>Confirmar Recebimento e Concluir</strong> ou adicione itens avulsos abaixo se desejar discriminá-los.</div>";
    } else {
      container.innerHTML =
        "<p style='color: #d32f2f; font-size: 13px; font-weight: 600;'>Nenhum item na lista. Adicione ao menos 1 item recolhido abaixo.</p>";
    }
    return;
  }

  container.innerHTML = "";

  itensEmConferencia.forEach((item, index) => {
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
            oninput="editarQuantidadeItemConferencia(${index}, this)"
          />
          <span style="font-size: 13px; font-weight: 600; min-width: 22px;">${item.unidade}</span>
          <button type="button" class="btn-remover" onclick="removerItemConferencia(${index})">Remover</button>
        </div>
      </div>
    `;
  });
}

function editarQuantidadeItemConferencia(index, input) {
  const unidade = itensEmConferencia[index].unidade;
  let apenasNumeros = input.value.replace(/\D/g, "");

  if (apenasNumeros === "") {
    input.value = "";
    itensEmConferencia[index].quantidade = "";
    return;
  }

  if (unidade === "Kg") {
    const formatado = (parseInt(apenasNumeros, 10) / 1000)
      .toFixed(3)
      .replace(".", ",");
    input.value = formatado;
    itensEmConferencia[index].quantidade = formatado;
  } else {
    const formatado = String(parseInt(apenasNumeros, 10));
    input.value = formatado;
    itensEmConferencia[index].quantidade = formatado;
  }
}

function removerItemConferencia(index) {
  itensEmConferencia.splice(index, 1);
  renderizarItensConferencia();
}

function mudarUnidadeConferencia() {
  const unidade = document.getElementById("conf-unidade").value;
  const campoQtd = document.getElementById("conf-quantidade");
  campoQtd.value = "";
  campoQtd.placeholder = unidade === "Kg" ? "0,000" : "0";
}

function formatarQuantidadeConferencia() {
  const unidade = document.getElementById("conf-unidade").value;
  const campoQtd = document.getElementById("conf-quantidade");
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

function aoDigitarCodigoConferencia(tipo, input) {
  if (tipo === "EAN") {
    input.value = input.value.replace(/\D/g, "").slice(0, 13);
  } else {
    input.value = input.value.replace(/\D/g, "");
  }

  const codigoAtual = input.value.trim();

  if (
    ultimoCodigoConferencia !== "" &&
    `${tipo}:${codigoAtual}` !== ultimoCodigoConferencia
  ) {
    ultimoCodigoConferencia = "";
    if (tipo === "SKU") {
      document.getElementById("conf-ean").value = "";
    } else {
      document.getElementById("conf-sku").value = "";
    }
    document.getElementById("conf-descricao").value = "";
    document.getElementById("conf-descricao").placeholder =
      "Descrição do produto *";
    document.getElementById("conf-unidade").value = "Un";
    mudarUnidadeConferencia();
  }
}

async function buscarProdutoConferencia(tipo) {
  const campoSku = document.getElementById("conf-sku");
  const campoEan = document.getElementById("conf-ean");
  const campoDesc = document.getElementById("conf-descricao");
  const campoUnidade = document.getElementById("conf-unidade");
  const campoQtd = document.getElementById("conf-quantidade");

  const codigo =
    tipo === "SKU" ? campoSku.value.trim() : campoEan.value.trim();

  if (!codigo || `${tipo}:${codigo}` === ultimoCodigoConferencia) return;
  ultimoCodigoConferencia = `${tipo}:${codigo}`;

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
        mudarUnidadeConferencia();
      }

      ultimoCodigoConferencia = `SKU:${campoSku.value.trim()}`;
      campoQtd.focus();
    } else {
      campoDesc.placeholder = "Não encontrado (digite manual) *";
    }
  } catch (erro) {
    campoDesc.placeholder = "Descrição do produto *";
  }
}

function adicionarItemConferencia() {
  const sku = document.getElementById("conf-sku").value.trim();
  const ean = document.getElementById("conf-ean").value.trim();
  const descricao = document.getElementById("conf-descricao").value.trim();
  const unidade = document.getElementById("conf-unidade").value;
  const quantidade = document.getElementById("conf-quantidade").value.trim();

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

  const jaExiste = itensEmConferencia.some(
    (item) => item.sku === sku || (ean !== "" && item.ean === ean)
  );

  if (jaExiste) {
    alert(
      "Este produto (SKU ou EAN) já está na lista de conferência! Altere a quantidade diretamente no item listado acima."
    );
    return;
  }

  itensEmConferencia.push({ ean, sku, descricao, unidade, quantidade });

  document.getElementById("conf-sku").value = "";
  document.getElementById("conf-ean").value = "";
  document.getElementById("conf-descricao").value = "";
  document.getElementById("conf-descricao").placeholder = "Descrição do produto *";
  document.getElementById("conf-unidade").value = "Un";
  document.getElementById("conf-quantidade").value = "";
  document.getElementById("conf-quantidade").placeholder = "Qtd *";
  ultimoCodigoConferencia = "";
  document.getElementById("conf-sku").focus();

  renderizarItensConferencia();
}

async function confirmarConclusaoConferencia() {
  const temItemInvalido = itensEmConferencia.some(
    (i) => !i.quantidade || i.quantidade === "0" || i.quantidade === "0,000"
  );

  if (
    (!compraInteiraEmConferencia && itensEmConferencia.length === 0) ||
    temItemInvalido
  ) {
    alert(
      "Verifique os itens: é obrigatório ter ao menos 1 item com quantidade maior que zero."
    );
    return;
  }

  const botao = document.getElementById("btn-confirmar-conclusao");
  botao.disabled = true;
  botao.textContent = "Concluindo na Planilha...";

  try {
    const resposta = await portalFetchApi(URL_API_PLANILHA, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        acao: "atualizarStatus",
        protocolo: protocoloEmConferencia,
        novoStatus: "Concluída",
        produtosConferidos: itensEmConferencia,
      }),
    });

    const resultado = await resposta.json();
    if (resultado.sucesso) {
      const indice = cacheSolicitacoes.findIndex(
        (s) => s.protocolo === protocoloEmConferencia
      );
      const solConcluida = indice !== -1 ? cacheSolicitacoes[indice] : null;
      if (solConcluida) {
        solConcluida.status = "Concluída";
        solConcluida.produtos = [...itensEmConferencia];
      }

      document.getElementById("modal-conferencia").close();
      renderizarTabela(false);

      if (solConcluida && solConcluida.tipo === "DEV") {
        const abrirEstorno = confirm(
          `Devolução ${protocoloEmConferencia} concluída com sucesso!\n\nDeseja abrir agora a Solicitação de Estorno (EST) já preenchida com os dados deste pedido?`
        );
        if (abrirEstorno) {
          window.location.href = `estorno/index.html?dev=${protocoloEmConferencia}`;
        }
      } else {
        alert(
          `Solicitação ${protocoloEmConferencia} concluída com sucesso!\n\nA opção "WhatsApp Conclusão" no menu já está pronta.`
        );
      }
    } else {
      alert("Erro ao concluir na planilha: " + resultado.erro);
    }
  } catch (erro) {
    alert("Falha de conexão ao tentar concluir a solicitação.");
  } finally {
    botao.disabled = false;
    botao.textContent = "Confirmar Recebimento e Concluir";
  }
}

