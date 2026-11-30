// =========================================================================
// E-MAIL FINANCEIRO E STATUS SIMPLES (ESTORNO)
// =========================================================================

function abrirModalEmailEstorno(protocolo) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (!sol) return;

  // Evita interpretar a string "false" da planilha como pedido não pago.
  const flagNaoPago = String(sol.pedidoNaoPago ?? "").trim().toLowerCase();
  const isNaoPago = sol.pedidoNaoPago === true || flagNaoPago === "true" || flagNaoPago === "1";
  const valorEstornar = isNaoPago
    ? "R$ 0,00 (Não pago)"
    : sol.valorDevolvido || sol.valorEstorno || "R$ 0,00";
  const valorPedidoExibido = isNaoPago
    ? "R$ 0,00 (Não pago)"
    : sol.valorPedido || "Não informado";

  const assunto = isNaoPago
    ? `Cancelamento / Baixa Fiscal (Pedido Não Pago) - Pedido #${sol.numeroPedido}${sol.sequenciaCliente ? ` | SEQ ${sol.sequenciaCliente}` : ""}`
    : `Solicitação de Estorno - Pedido #${sol.numeroPedido}${sol.sequenciaCliente ? ` | SEQ ${sol.sequenciaCliente}` : ""}`;

  const linhaDev = sol.protocoloDevolucao
    ? `• Protocolo de Devolução: ${sol.protocoloDevolucao} (uso interno do setor)\n`
    : "";

  const blocoFinanceiro = isNaoPago
    ? `- Situação do Pagamento: PEDIDO NÃO PAGO (Compra cancelada antes do pagamento — sem estorno financeiro)\n- Valor do Pedido: ${valorPedidoExibido}\n- Valor Devolvido (a Estornar): ${valorEstornar}\n- Forma de Pagamento: ${sol.formaPagamento || "Não pago (Compra cancelada)"}`
    : `- Valor do Pedido: ${valorPedidoExibido}\n- Valor Devolvido (a Estornar): ${valorEstornar}\n- Forma de Pagamento: ${sol.formaPagamento || "Não informada"}`;

  const corpo = `Olá,

Segue ${isNaoPago ? "registro de cancelamento de pedido não pago" : "solicitação de estorno"} cliente E-Commerce (Bigmais em Casa):

- Data de Solicitação: ${sol.dataSolicitacao}
- Loja: ${sol.loja || "Não informada"}
- Solicitante: ${sol.solicitante}

CONTROLE INTERNO DO SETOR E-COMMERCE (USO EXCLUSIVO DO SETOR — NÃO É CÓDIGO DO FINANCEIRO):

- Protocolo de Estorno: ${sol.protocolo} (uso interno do setor)
${linhaDev}
DADOS DO CLIENTE:

- Nome do Cliente: ${sol.cliente.nome}
- CPF do Cliente: ${sol.cliente.cpf}
- Sequência Cliente (SEQ): ${sol.sequenciaCliente || "Não informada"}
- Telefone (WhatsApp): ${sol.cliente.telefone}

DADOS FISCAIS E FINANCEIROS:

- Número do Pedido: #${sol.numeroPedido}
- Nota Fiscal do Pedido (Nº): ${sol.nfPedido || "Não informada"}
- Nota Fiscal da Devolução: ${sol.nfDevolucao || "Não informada"}
${blocoFinanceiro}

MOTIVO DA SOLICITAÇÃO:

- Motivo: ${sol.motivo || "Não especificado"}
- Detalhes / Observação: ${sol.observacao || "Sem observações adicionais."}

Qualquer dúvida estamos à disposição.

Atenciosamente, Equipe E-commerce Bigmais em Casa.`;

  document.getElementById("painel-email-assunto").value = assunto;
  document.getElementById("painel-email-corpo").value = corpo;
  document.getElementById("btn-copiar-email-painel").textContent =
    "Copiar Assunto e E-mail";
  document.getElementById("modal-email-estorno").showModal();
}

async function copiarEmailPainel() {
  const assunto = document.getElementById("painel-email-assunto").value;
  const corpo = document.getElementById("painel-email-corpo").value;
  try {
    await navigator.clipboard.writeText(`Assunto: ${assunto}\n\n${corpo}`);
    const btn = document.getElementById("btn-copiar-email-painel");
    btn.textContent = "✓ Copiado!";
    setTimeout(() => {
      btn.textContent = "Copiar Assunto e E-mail";
    }, 2500);
  } catch (e) {
    document.getElementById("painel-email-corpo").select();
    document.execCommand("copy");
  }
}

async function atualizarStatusSimples(protocolo, novoStatus) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (sol && sol.tipo === "DEV" && obterEstornoVinculado(sol.protocolo)) {
    alert(
      "Esta devolução está vinculada a um estorno ativo e não pode ter o status alterado."
    );
    return;
  }

  const confirmar = confirm(
    `Alterar o status da solicitação ${protocolo} para "${novoStatus}"?`
  );
  if (!confirmar) return;

  try {
    const resposta = await portalFetchApi(URL_API_PLANILHA, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        acao: "atualizarStatus",
        protocolo: protocolo,
        novoStatus: novoStatus,
      }),
    });

    const resultado = await resposta.json();
    if (resultado.sucesso) {
      const indice = cacheSolicitacoes.findIndex(
        (s) => s.protocolo === protocolo
      );
      if (indice !== -1) {
        cacheSolicitacoes[indice].status = novoStatus;
      }
      renderizarTabela(false);
    } else {
      alert("Erro ao atualizar status: " + resultado.erro);
    }
  } catch (e) {
    alert("Falha de conexão ao atualizar status.");
  }
}

