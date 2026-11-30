// =========================================================================
// IMPRESSÃO DO CANHOTO / COMPROVANTE EM 2 VIAS (A4 RETRATO)
// =========================================================================

function montarHTMLViaCanhoto(sol, rotuloVia, tituloDocumento, termoRodape, classeExtra) {
  const temItensIndividuais = sol.produtos && sol.produtos.length > 0;
  const isCompraInteira = Boolean(sol.compraInteira) && !temItensIndividuais;
  const isTroca = sol.tipo === "TRC";

  let conteudoProdutosHTML = "";

  if (isCompraInteira) {
    const tipoOperacaoTexto = isTroca ? "TROCA TOTAL" : "DEVOLUÇÃO TOTAL";
    conteudoProdutosHTML = `
      <div class="canhoto-box-compra-inteira">
        <div class="canhoto-compra-inteira-titulo">
          ☑ ${tipoOperacaoTexto} — COMPRA INTEIRA (PEDIDO #${sol.numeroPedido})
        </div>
        <div class="canhoto-compra-inteira-desc">
          Refere-se à devolução/troca integral de todos os itens constantes no pedido <strong>#${sol.numeroPedido}</strong>, dispensando a discriminação item a item. Conferir volumes e itens conforme cupom/nota do pedido.
        </div>
      </div>
    `;
  } else {
    const linhasItensHTML = (sol.produtos || [])
      .map((item) => {
        const unidadeTexto = item.unidade === "Un" ? "" : ` ${item.unidade}`;
        return `
          <tr>
            <td style="text-align: center; width: 26px; font-size: 13px;">☐</td>
            <td style="width: 62px;">${item.sku || "-"}</td>
            <td style="width: 98px;">${item.ean || "-"}</td>
            <td style="font-weight: 700;">${item.descricao}</td>
            <td style="text-align: center; width: 72px; font-weight: 800;">${item.quantidade}${unidadeTexto}</td>
            <td style="text-align: center; width: 76px;"></td>
          </tr>
        `;
      })
      .join("");

    conteudoProdutosHTML = `
      <table class="canhoto-tabela">
        <thead>
          <tr>
            <th style="text-align: center; width: 26px;">OK</th>
            <th style="width: 62px;">SKU</th>
            <th style="width: 98px;">EAN</th>
            <th>Descrição do Produto</th>
            <th style="text-align: center; width: 72px;">Qtd. Solic.</th>
            <th style="text-align: center; width: 76px;">Qtd. Conf.</th>
          </tr>
        </thead>
        <tbody>
          ${linhasItensHTML}
        </tbody>
      </table>
    `;
  }

  const enderecoCompleto = sol.entregueEmLoja
    ? "ENTREGUE EM LOJA (Cliente trouxe o produto presencialmente)"
    : `${sol.endereco.rua}, nº ${sol.endereco.numero}${
        sol.endereco.complemento ? ` (${sol.endereco.complemento})` : ""
      } — Bairro: ${sol.endereco.bairro} — ${sol.endereco.cidade}/${sol.endereco.estado} — CEP: ${sol.endereco.cep}`;

  const tituloBlocoLogistica = sol.entregueEmLoja
    ? "Modalidade de Entrega & Motivo"
    : "Endereço de Coleta & Motivo";

  const labelEndereco = sol.entregueEmLoja ? "Local:" : "Endereço:";
  const labelDataOperacao = sol.entregueEmLoja
    ? isTroca
      ? "Data/Hora da Troca:"
      : "Data/Hora da Entrega:"
    : "Data/Hora da Coleta:";

  return `
    <div class="canhoto-via ${classeExtra}">
      <div>
        <div class="canhoto-cabecalho">
          <div>
            <span class="canhoto-etiqueta-via">${rotuloVia}</span>
            <div class="canhoto-titulo">${tituloDocumento}</div>
            <div class="canhoto-subtitulo">
              <strong>Loja:</strong> ${sol.loja || "Não informada"} |
              <strong>Pedido:</strong> #${sol.numeroPedido} |
              <strong>Data:</strong> ${sol.dataSolicitacao}
            </div>
          </div>
          <div class="canhoto-box-protocolo">
            <div style="font-size: 8px; font-weight: 800; text-transform: uppercase;">Protocolo</div>
            <div style="font-size: 14px; font-weight: 900;">${sol.protocolo}</div>
          </div>
        </div>

        <div class="canhoto-grid-info">
          <div class="canhoto-bloco">
            <div class="canhoto-bloco-titulo">Dados do Cliente</div>
            <div class="canhoto-linha-cliente">
              <span><strong>Nome:</strong> ${sol.cliente.nome}</span>
              <span><strong>CPF:</strong> ${sol.cliente.cpf}</span>
              <span><strong>WhatsApp:</strong> ${sol.cliente.telefone}</span>
            </div>
          </div>

          <div class="canhoto-bloco">
            <div class="canhoto-bloco-titulo">${tituloBlocoLogistica}</div>
            <div><strong>${labelEndereco}</strong> ${enderecoCompleto}</div>
            <div style="margin-top: 2px;">
              <strong>Motivo:</strong> ${sol.motivo}${sol.observacao ? ` — <strong>Obs.:</strong> ${sol.observacao}` : ""}
            </div>
          </div>
        </div>

        ${conteudoProdutosHTML}
      </div>

      <div class="canhoto-rodape">
        <div class="canhoto-termo">
          ${termoRodape}<br>
          <strong>${labelDataOperacao}</strong> ____/____/20____ às ____:____.
        </div>
        <div class="canhoto-assinaturas">
          <div class="canhoto-linha-assinatura">Assinatura do Cliente / Responsável</div>
          <div class="canhoto-linha-assinatura">Nome Legível / Doc. (RG ou CPF)</div>
          <div class="canhoto-linha-assinatura">${sol.entregueEmLoja ? "Assinatura do Atendente / Loja" : "Assinatura do Motorista"}</div>
        </div>
      </div>
    </div>
  `;
}

function imprimirCanhotoColeta(protocolo) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (!sol) return;

  const isTroca = sol.tipo === "TRC";
  const naLoja = Boolean(sol.entregueEmLoja);

  const via1HTML = isTroca
    ? montarHTMLViaCanhoto(
        sol,
        naLoja ? "1ª VIA — EMPRESA / LOJA" : "1ª VIA — EMPRESA / MOTORISTA",
        "BIGMAIS EM CASA — CANHOTO DE TROCA",
        naLoja
          ? "Declaro que os itens conferidos acima foram trocados presencialmente na unidade do Bigmais em Casa."
          : "Declaro que os itens conferidos acima foram trocados/recolhidos pelo motorista do Bigmais em Casa.",
        "canhoto-via-superior"
      )
    : montarHTMLViaCanhoto(
        sol,
        naLoja ? "1ª VIA — EMPRESA / LOJA" : "1ª VIA — EMPRESA / MOTORISTA",
        naLoja
          ? "BIGMAIS EM CASA — COMPROVANTE DE DEVOLUÇÃO EM LOJA"
          : "BIGMAIS EM CASA — CANHOTO DE RECOLHIMENTO",
        naLoja
          ? "Declaro que os itens referentes a esta solicitação foram entregues presencialmente pelo cliente na unidade do Bigmais em Casa."
          : "Declaro que os itens conferidos acima foram recolhidos/entregues para devolução ao Bigmais em Casa.",
        "canhoto-via-superior"
      );

  const via2HTML = isTroca
    ? montarHTMLViaCanhoto(
        sol,
        "2ª VIA — CLIENTE (COMPROVANTE DE TROCA)",
        "BIGMAIS EM CASA — COMPROVANTE DE TROCA",
        "Comprovante do cliente referente aos itens trocados junto ao Bigmais em Casa.",
        ""
      )
    : montarHTMLViaCanhoto(
        sol,
        "2ª VIA — CLIENTE (COMPROVANTE DE DEVOLUÇÃO)",
        naLoja
          ? "BIGMAIS EM CASA — COMPROVANTE DE DEVOLUÇÃO"
          : "BIGMAIS EM CASA — COMPROVANTE DE RECOLHIMENTO",
        naLoja
          ? "Comprovante do cliente referente aos itens entregues para devolução na unidade do Bigmais em Casa."
          : "Comprovante do cliente referente aos itens recolhidos para devolução ao Bigmais em Casa.",
        ""
      );

  const areaImpressao = document.getElementById("area-impressao-canhoto");
  areaImpressao.innerHTML = via1HTML + via2HTML;

  window.print();
}

