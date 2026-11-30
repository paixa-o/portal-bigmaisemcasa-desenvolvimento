function renderizarTabela(resetarLimite = true) {
  if (resetarLimite) {
    limiteExibicaoTabela = TAMANHO_LOTE_TABELA;
  }

  const termoBusca = document
    .getElementById("filtro-busca")
    .value.trim()
    .toLowerCase();
  const termoSemHifen = termoBusca.replace(/[-\s]/g, "");
  const termoLimpoNumeros = termoBusca.replace(/\D/g, "");

  const filtroLoja = document.getElementById("filtro-loja").value;
  const filtroTipo = document.getElementById("filtro-tipo").value;
  const filtroStatus = document.getElementById("filtro-status").value;

  const listaValida = cacheSolicitacoes.filter(
    (item) => item && typeof item === "object" && item.protocolo
  );

  const listaPorLoja =
    filtroLoja === "TODOS"
      ? listaValida
      : listaValida.filter((item) => String(item.loja || "") === filtroLoja);
  atualizarKPIs(listaPorLoja);

  const filtradas = listaValida.filter((item) => {
    const lojaStr = String(item.loja || "");
    const tipoStr = String(item.tipo || "");
    const statusStr = String(item.status || "");

    const bateLoja = filtroLoja === "TODOS" || lojaStr === filtroLoja;
    const bateTipo = filtroTipo === "TODOS" || tipoStr === filtroTipo;
    const bateStatus = filtroStatus === "TODOS" || statusStr === filtroStatus;

    const protocoloStr = String(item.protocolo || "");
    const protocoloLower = protocoloStr.toLowerCase();
    const protocoloSemHifen = protocoloLower.replace(/[-\s]/g, "");
    const protocoloApenasNumeros = protocoloStr.replace(/\D/g, "");

    const pedidoStr = String(item.numeroPedido || "");
    const clienteObj = item.cliente || {};
    const nomeClienteStr = String(clienteObj.nome || "");
    const cpfClienteStr = String(clienteObj.cpf || "");
    const telClienteStr = String(clienteObj.telefone || "");

    const cpfLimpo = cpfClienteStr.replace(/\D/g, "");
    const telefoneLimpo = telClienteStr.replace(/\D/g, "");

    const bateBusca =
      termoBusca === "" ||
      protocoloLower.includes(termoBusca) ||
      (termoSemHifen !== "" && protocoloSemHifen.includes(termoSemHifen)) ||
      (termoLimpoNumeros !== "" &&
        protocoloApenasNumeros.includes(termoLimpoNumeros)) ||
      pedidoStr.toLowerCase().includes(termoBusca.replace(/^#+/, "")) ||
      nomeClienteStr.toLowerCase().includes(termoBusca) ||
      cpfClienteStr.includes(termoBusca) ||
      (termoLimpoNumeros !== "" &&
        (cpfLimpo.includes(termoLimpoNumeros) ||
          telefoneLimpo.includes(termoLimpoNumeros)));

    return bateLoja && bateTipo && bateStatus && bateBusca;
  });

  const tbody = document.getElementById("corpo-tabela-solicitacoes");
  const barraPaginacao = document.getElementById("barra-paginacao-tabela");
  const infoPaginacao = document.getElementById("info-paginacao-tabela");
  const btnVerMais = document.getElementById("btn-ver-mais-solicitacoes");

  if (filtradas.length === 0) {
    if (barraPaginacao) barraPaginacao.style.display = "none";
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 30px; color: #777;">
          Nenhuma solicitação encontrada para os filtros selecionados.
        </td>
      </tr>
    `;
    return;
  }

  const ordenadas = ordenarSolicitacoesTabela(filtradas);
  const itensVisiveis = ordenadas.slice(0, limiteExibicaoTabela);

  if (barraPaginacao && infoPaginacao && btnVerMais) {
    barraPaginacao.style.display = "flex";
    infoPaginacao.textContent = `Exibindo ${itensVisiveis.length} de ${ordenadas.length} solicitação(ões)`;
    btnVerMais.style.display =
      itensVisiveis.length < ordenadas.length ? "inline-block" : "none";
  }

  tbody.innerHTML = "";

  itensVisiveis.forEach((sol) => {
    const isEstorno = sol.tipo === "EST";
    const isDevolucao = sol.tipo === "DEV";
    const isEmAberto =
      sol.status === "Em andamento" || sol.status === "Aguardando Financeiro";

    const clienteSeg = sol.cliente || { nome: "-", cpf: "", telefone: "" };

    const estornoVinculado = isDevolucao
      ? obterEstornoVinculado(sol.protocolo)
      : null;

    // Bloqueio total da DEV enquanto estiver conectada a um EST não cancelado
    const devBloqueadaPorEstorno = Boolean(estornoVinculado);

    const classeBadgeStatus =
      sol.status === "Concluída"
        ? "badge-concluida"
        : sol.status === "Cancelada"
          ? "badge-cancelada"
          : sol.status === "Aguardando Financeiro"
            ? "badge-aguardando-fin"
            : "badge-andamento";

    const classeBadgeTipo =
      sol.tipo === "DEV"
        ? "badge-tipo-dev"
        : sol.tipo === "TRC"
          ? "badge-tipo-trc"
          : "badge-tipo-est";

    const qtdItens = Array.isArray(sol.produtos) ? sol.produtos.length : 0;
    const textoColunaItens = isEstorno
      ? `<strong style="color: #0369a1;">${sol.valorDevolvido || sol.valorEstorno || "-"}</strong>`
      : sol.compraInteira && qtdItens === 0
        ? `<span class="badge-compra-inteira">Compra Inteira</span>`
        : `${qtdItens} ${qtdItens === 1 ? "item" : "itens"}`;

    const isConcluida = sol.status === "Concluída";
    const textoWppMenu = isConcluida
      ? "WhatsApp Conclusão"
      : sol.whatsappEnviado
        ? "WhatsApp (Enviado ✓)"
        : "Enviar WhatsApp";
    const classeWppMenu = isConcluida
      ? "item-wpp"
      : sol.whatsappEnviado
        ? "item-wpp-enviado"
        : "item-wpp";

    const mostrarBotaoCanhoto = sol.tipo === "DEV" || sol.tipo === "TRC";

    const podeEditarDevTrc =
      !isEstorno && sol.status === "Em andamento" && !devBloqueadaPorEstorno;
    const podeEditarEstorno = isEstorno && isEmAberto;

    tbody.innerHTML += `
      <tr>
        <td>
          <strong>${sol.protocolo}</strong>
          ${sol.entregueEmLoja ? `<br><span class="badge-loja-entrega">ENTREGA EM LOJA</span>` : ""}
          ${sol.protocoloDevolucao ? `<br><small style="color: #0369a1; font-weight: 600;">Ref: ${sol.protocoloDevolucao}</small>` : ""}
          ${estornoVinculado ? `<br><span class="badge-vinculada-est" title="DEV bloqueada enquanto vinculada a este estorno">ESTORNO: ${estornoVinculado.protocolo}</span>` : ""}
        </td>
        <td><small style="font-weight: 600; color: #334155;">${sol.loja || "-"}</small></td>
        <td><span class="badge ${classeBadgeTipo}">${sol.tipo}</span></td>
        <td>${sol.dataSolicitacao || "-"}</td>
        <td>
          ${clienteSeg.nome || "-"}<br>
          <small style="color: #666;">${clienteSeg.telefone || ""}</small>
        </td>
        <td>#${String(sol.numeroPedido || "").replace(/^#+/, "")}</td>
        <td>${textoColunaItens}</td>
        <td><span class="badge ${classeBadgeStatus}">${sol.status || "Em andamento"}</span></td>
        <td>
          <div class="acoes-linha">
            ${
              mostrarBotaoCanhoto
                ? `<button type="button" class="btn-acao-tabela btn-canhoto" onclick="imprimirCanhotoColeta('${sol.protocolo}')" title="Imprimir comprovante em 2 vias (A4 Retrato)">
                    Canhoto
                  </button>`
                : ""
            }
            ${
              isEstorno
                ? `<button type="button" class="btn-acao-tabela btn-email-fin" onclick="abrirModalEmailEstorno('${sol.protocolo}')" title="Copiar e-mail para o financeiro">
                    E-mail Fin.
                  </button>`
                : ""
            }

            <div class="menu-tres-pontinhos-wrapper">
              <button
                type="button"
                class="btn-tres-pontinhos"
                onclick="alternarMenuDropdown(event, '${sol.protocolo}')"
                title="Mais ações"
              >
                ⋮
              </button>
              <div class="dropdown-acoes" id="dropdown-${sol.protocolo}">
                <button type="button" class="dropdown-item" onclick="fecharTodosMenusDropdown(); verDetalhes('${sol.protocolo}')">
                  Ver Detalhes
                </button>
                ${
                  podeEditarDevTrc
                    ? `<button type="button" class="dropdown-item" onclick="fecharTodosMenusDropdown(); abrirModalEdicao('${sol.protocolo}')">
                        Editar Solicitação
                      </button>`
                    : ""
                }
                ${
                  podeEditarEstorno
                    ? `<button type="button" class="dropdown-item" onclick="fecharTodosMenusDropdown(); abrirModalEdicaoEstorno('${sol.protocolo}')">
                        Editar Estorno
                      </button>`
                    : ""
                }
                <button type="button" class="dropdown-item ${classeWppMenu}" onclick="fecharTodosMenusDropdown(); enviarWhatsApp('${sol.protocolo}')">
                  ${textoWppMenu}
                </button>

                ${
                  devBloqueadaPorEstorno
                    ? `<div class="dropdown-divisor"></div>
                       <div style="padding: 8px 14px; font-size: 11.5px; color: #c2410c; background: #fff7ed; line-height: 1.35;">
                         🔒 Bloqueada (vinculada ao estorno <strong>${estornoVinculado.protocolo}</strong>). Cancele o estorno para liberar alterações.
                       </div>`
                    : `
                      <div class="dropdown-divisor"></div>
                      ${
                        isEstorno && sol.status === "Em andamento"
                          ? `<button type="button" class="dropdown-item" style="color: #0284c7;" onclick="fecharTodosMenusDropdown(); atualizarStatusSimples('${sol.protocolo}', 'Aguardando Financeiro')">
                              Marcar Aguard. Financeiro
                            </button>`
                          : ""
                      }
                      ${
                        isEmAberto
                          ? isEstorno
                            ? `<button type="button" class="dropdown-item item-concluir" onclick="fecharTodosMenusDropdown(); atualizarStatusSimples('${sol.protocolo}', 'Concluída')">
                                Concluir Estorno
                              </button>`
                            : `<button type="button" class="dropdown-item item-concluir" onclick="fecharTodosMenusDropdown(); abrirModalConferencia('${sol.protocolo}')">
                                Concluir (Conferir)
                              </button>`
                          : ""
                      }
                      ${
                        isEmAberto
                          ? `<button type="button" class="dropdown-item item-cancelar" onclick="fecharTodosMenusDropdown(); abrirModalCancelamento('${sol.protocolo}')">
                              Cancelar Solicitação
                            </button>`
                          : `<button type="button" class="dropdown-item" onclick="fecharTodosMenusDropdown(); reabrirSolicitacao('${sol.protocolo}')">
                              Reabrir Solicitação
                            </button>`
                      }
                      ${
                        isDevolucao && sol.status === "Concluída" && !estornoVinculado
                          ? `<div class="dropdown-divisor"></div>
                             <button type="button" class="dropdown-item" style="color: #0284c7;" onclick="window.location.href='estorno/index.html?dev=${sol.protocolo}'">
                               Solicitar Estorno (EST) →
                             </button>`
                          : ""
                      }
                    `
                }
              </div>
            </div>
          </div>
        </td>
      </tr>
    `;
  });
}

