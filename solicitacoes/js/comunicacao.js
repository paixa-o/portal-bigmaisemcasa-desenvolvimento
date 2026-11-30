// =========================================================================
// DETALHES E WHATSAPP (DEV, TRC e EST)
// =========================================================================

function verDetalhes(protocolo) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (!sol) return;

  const isEstorno = sol.tipo === "EST";
  const tituloTipo =
    sol.tipo === "TRC" ? "Troca" : isEstorno ? "Estorno" : "Devolução";
  document.getElementById("detalhe-titulo").textContent =
    `${sol.protocolo} — ${tituloTipo} (${sol.status})`;

  const blocoCancelamentoHTML =
    sol.status === "Cancelada" && sol.motivoCancelamento
      ? `<div style="background: #fef2f2; border: 1px solid #fecaca; padding: 10px; border-radius: 6px; margin-top: 8px; color: #991b1b;">
           <p style="margin-bottom: 2px;"><strong>Motivo do Cancelamento:</strong> ${sol.motivoCancelamento}</p>
           ${sol.responsavelCancelamento ? `<p style="margin-bottom: 0;"><strong>Cancelado por:</strong> ${sol.responsavelCancelamento}</p>` : ""}
         </div>`
      : "";

  const botoesModal = document.getElementById("detalhe-botoes");

  if (isEstorno) {
    document.getElementById("detalhe-corpo").innerHTML = `
      <p><strong>Loja:</strong> ${sol.loja || "Não informada"} | <strong>Data de Solicitação:</strong> ${sol.dataSolicitacao}</p>
      <p><strong>Solicitante:</strong> ${sol.solicitante} | <strong>Pedido:</strong> #${sol.numeroPedido}</p>
      ${sol.protocoloDevolucao ? `<p><strong>Devolução Vinculada:</strong> ${sol.protocoloDevolucao}</p>` : ""}
      <p><strong>Motivo:</strong> ${sol.motivo}</p>
      ${sol.observacao ? `<p><strong>Observação:</strong> ${sol.observacao}</p>` : ""}
      ${blocoCancelamentoHTML}
      <hr style="margin: 12px 0; border: none; border-top: 1px solid #eee;">
      <p><strong>Cliente:</strong> ${sol.cliente.nome} | <strong>CPF:</strong> ${sol.cliente.cpf}</p>
      <p><strong>Sequência Cliente (SEQ):</strong> ${sol.sequenciaCliente || "-"} | <strong>Telefone:</strong> ${sol.cliente.telefone}</p>
      <hr style="margin: 12px 0; border: none; border-top: 1px solid #eee;">
      <p><strong>NF do Pedido:</strong> ${sol.nfPedido || "-"} | <strong>NF da Devolução:</strong> ${sol.nfDevolucao || "-"}</p>
      <p><strong>Valor do Pedido:</strong> ${sol.valorPedido || "-"} | <strong>Valor Devolvido:</strong> <strong style="color: #0369a1;">${sol.valorDevolvido || sol.valorEstorno || "-"}</strong></p>
      <p><strong>Forma de Pagamento:</strong> ${sol.formaPagamento || "-"}</p>
    `;

    botoesModal.innerHTML = `
      <button type="button" class="btn-azul" onclick="document.getElementById('modal-detalhes').close(); abrirModalEmailEstorno('${sol.protocolo}')">
        Copiar E-mail Financeiro
      </button>
      <button type="button" class="btn-cancelar" onclick="document.getElementById('modal-detalhes').close()">
        Fechar
      </button>
    `;
  } else {
    const temItensIndividuais = sol.produtos && sol.produtos.length > 0;
    const isCompraInteira = Boolean(sol.compraInteira) && !temItensIndividuais;
    const estornoVinc =
      sol.tipo === "DEV" ? obterEstornoVinculado(sol.protocolo) : null;

    const listaProdutosHTML = isCompraInteira
      ? `<div class="aviso-compra-inteira" style="margin-top: 6px;">
           <strong>Compra Inteira:</strong> Devolução/troca integral de todos os itens do pedido <strong>#${sol.numeroPedido}</strong>.
         </div>`
      : `<ul style="margin-left: 20px; margin-top: 5px;">${sol.produtos
          .map(
            (p) =>
              `<li><strong>${p.quantidade} ${p.unidade}</strong> x ${p.descricao} <small>(SKU: ${p.sku}${p.ean ? ` | EAN: ${p.ean}` : ""})</small></li>`
          )
          .join("")}</ul>`;

    const tituloLista =
      sol.status === "Concluída"
        ? "Itens conferidos / recebidos:"
        : "Itens da solicitação:";

    const enderecoDetalhesHTML = sol.entregueEmLoja
      ? `<span class="badge-loja-entrega" style="font-size: 12px;">ENTREGUE EM LOJA (Cliente trouxe o produto até a loja)</span>`
      : `${sol.endereco.rua}, ${sol.endereco.numero} - ${sol.endereco.bairro}, ${sol.endereco.cidade}/${sol.endereco.estado} - CEP: ${sol.endereco.cep} ${sol.endereco.complemento ? `(${sol.endereco.complemento})` : ""}`;

    const mostrarCanhoto = sol.tipo === "DEV" || sol.tipo === "TRC";

    document.getElementById("detalhe-corpo").innerHTML = `
      <p><strong>Loja:</strong> ${sol.loja || "Não informada"} | <strong>Data:</strong> ${sol.dataSolicitacao}</p>
      <p><strong>Solicitante:</strong> ${sol.solicitante} | <strong>Pedido:</strong> #${sol.numeroPedido}</p>
      ${estornoVinc ? `<p><strong>Estorno Vinculado:</strong> <span class="badge-vinculada-est">${estornoVinc.protocolo} (${estornoVinc.status}) — DEV bloqueada</span></p>` : ""}
      <p><strong>Motivo:</strong> ${sol.motivo}</p>
      ${sol.observacao ? `<p><strong>Observação:</strong> ${sol.observacao}</p>` : ""}
      ${blocoCancelamentoHTML}
      <hr style="margin: 12px 0; border: none; border-top: 1px solid #eee;">
      <p><strong>Cliente:</strong> ${sol.cliente.nome} (CPF: ${sol.cliente.cpf})</p>
      <p><strong>Telefone:</strong> ${sol.cliente.telefone}</p>
      <p><strong>Coleta / Entrega:</strong> ${enderecoDetalhesHTML}</p>
      <hr style="margin: 12px 0; border: none; border-top: 1px solid #eee;">
      <p><strong>${tituloLista}</strong></p>
      ${listaProdutosHTML}
    `;

    botoesModal.innerHTML = `
      ${
        mostrarCanhoto
          ? `<button type="button" class="btn-azul" onclick="document.getElementById('modal-detalhes').close(); imprimirCanhotoColeta('${sol.protocolo}')">
              Imprimir Canhoto (2 Vias)
            </button>`
          : ""
      }
      <button type="button" class="btn-cancelar" onclick="document.getElementById('modal-detalhes').close()">
        Fechar
      </button>
    `;
  }

  document.getElementById("modal-detalhes").showModal();
}

function enviarWhatsApp(protocolo) {
  const indice = cacheSolicitacoes.findIndex((s) => s.protocolo === protocolo);
  if (indice === -1) return;

  const sol = cacheSolicitacoes[indice];

  let telefoneLimpo = sol.cliente.telefone.replace(/\D/g, "");
  if (!telefoneLimpo.startsWith("55")) {
    telefoneLimpo = "55" + telefoneLimpo;
  }

  if (sol.tipo === "EST") {
    const valorEstornar = sol.valorDevolvido || sol.valorEstorno || "R$ 0,00";
    const msgEstorno =
      sol.status === "Concluída"
        ? `Olá, ${sol.cliente.nome}! Aqui é do Bigmais em Casa!

O estorno referente ao pedido #${sol.numeroPedido} (Protocolo: ${sol.protocolo}) no valor de ${valorEstornar} foi concluído pelo nosso setor financeiro.

Qualquer dúvida, estamos à disposição para te ajudar!

Bigmais em Casa, é diferente!`
        : `Olá, ${sol.cliente.nome}! Aqui é do Bigmais em Casa!

Sua solicitação de estorno referente ao pedido #${sol.numeroPedido} foi registrada com sucesso.

Protocolo: ${sol.protocolo}
Valor: ${valorEstornar}

Nossa equipe já encaminhou os dados para o setor financeiro. Qualquer dúvida, estamos à disposição para te ajudar!

Bigmais em Casa, é diferente!`;

    window.open(
      `https://wa.me/${telefoneLimpo}?text=${encodeURIComponent(msgEstorno)}`,
      "_blank"
    );

    if (!sol.whatsappEnviado) {
      cacheSolicitacoes[indice].whatsappEnviado = true;
      renderizarTabela(false);

      portalFetchApi(URL_API_PLANILHA, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          acao: "marcarWhatsApp",
          protocolo: protocolo,
        }),
      }).catch((err) =>
        console.error("Erro ao marcar WhatsApp na planilha:", err)
      );
    }
    return;
  }

  const isTroca = sol.tipo === "TRC";
  const temItensIndividuais = sol.produtos && sol.produtos.length > 0;
  const isCompraInteira = Boolean(sol.compraInteira) && !temItensIndividuais;
  let mensagemWhatsApp = "";

  if (sol.status === "Concluída") {
    const listaItensRecolhidos = isCompraInteira
      ? `- Compra inteira (todos os itens do pedido #${sol.numeroPedido})`
      : sol.produtos
          .map((item) => {
            const unidadeTexto = item.unidade === "Un" ? "" : ` ${item.unidade}`;
            return `${item.quantidade}${unidadeTexto} x ${item.descricao}`;
          })
          .join("\n");

    if (isTroca) {
      mensagemWhatsApp = `Olá, ${sol.cliente.nome}! Aqui é do Bigmais em Casa!

Sua solicitação de troca referente ao pedido #${sol.numeroPedido} foi concluída com sucesso.

Protocolo: ${sol.protocolo}

Itens trocados: 

${listaItensRecolhidos}

Qualquer dúvida, estamos à disposição para te ajudar!

Bigmais em Casa, é diferente!`;
    } else {
      mensagemWhatsApp = `Olá, ${sol.cliente.nome}! Aqui é do Bigmais em Casa!

Sua solicitação de devolução referente ao pedido #${sol.numeroPedido} foi efetuada com sucesso.

Protocolo: ${sol.protocolo}

Itens recolhidos: 

${listaItensRecolhidos}

Entraremos em contato para darmos seguimento ao estorno do valor pago. Qualquer dúvida, estamos à disposição para te ajudar!

Bigmais em Casa, é diferente!`;
    }
  } else {
    const listaItensTexto = isCompraInteira
      ? `- Compra inteira (todos os itens do pedido #${sol.numeroPedido})`
      : sol.produtos
          .map((item) => {
            const unidadeTexto = item.unidade === "Un" ? "" : ` ${item.unidade}`;
            return `${item.quantidade}${unidadeTexto} x ${item.descricao} - ${item.sku}`;
          })
          .join("\n");

    const tipoTexto = isTroca ? "troca" : "devolução";
    const fraseLogistica = sol.entregueEmLoja
      ? `Conforme combinado, aguardamos a entrega do(s) produto(s) na unidade ${sol.loja || "Bigmais"}.`
      : `Assim que o motorista estiver em rota, entraremos em contato.`;

    mensagemWhatsApp = `Olá, ${sol.cliente.nome}! Aqui é do Bigmais em Casa!

Sua solicitação de ${tipoTexto} referente ao pedido #${sol.numeroPedido} foi registrada com sucesso.

Protocolo: ${sol.protocolo}

Itens da solicitação: 

${listaItensTexto}

${fraseLogistica} Qualquer dúvida, estamos à disposição para te ajudar!

Bigmais em Casa, é diferente!`;
  }

  const urlWhatsApp = `https://wa.me/${telefoneLimpo}?text=${encodeURIComponent(mensagemWhatsApp)}`;
  window.open(urlWhatsApp, "_blank");

  if (!sol.whatsappEnviado) {
    cacheSolicitacoes[indice].whatsappEnviado = true;
    renderizarTabela(false);

    portalFetchApi(URL_API_PLANILHA, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        acao: "marcarWhatsApp",
        protocolo: protocolo,
      }),
    }).catch((err) =>
      console.error("Erro ao marcar WhatsApp na planilha:", err)
    );
  }
}

