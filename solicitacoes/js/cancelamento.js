// =========================================================================
// MODAL DE CANCELAMENTO E REABERTURA
// =========================================================================

function abrirModalCancelamento(protocolo) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (sol && sol.tipo === "DEV" && obterEstornoVinculado(sol.protocolo)) {
    alert(
      "Esta devolução está vinculada a um estorno ativo e não pode ser cancelada. Cancele o estorno primeiro."
    );
    return;
  }

  protocoloEmCancelamento = protocolo;

  document.getElementById("cancelamento-titulo").textContent =
    `Cancelar Solicitação - ${protocolo}`;
  document.getElementById("canc-responsavel").value = "";
  document.getElementById("canc-motivo-select").value = "";
  document.getElementById("canc-motivo-outro").value = "";
  document.getElementById("grupo-canc-outro").style.display = "none";

  document.getElementById("modal-cancelamento").showModal();
  document.getElementById("canc-responsavel").focus();
}

function verificarOutroMotivoCancelamento() {
  const select = document.getElementById("canc-motivo-select").value;
  const grupoOutro = document.getElementById("grupo-canc-outro");

  if (select === "OUTRO") {
    grupoOutro.style.display = "flex";
    document.getElementById("canc-motivo-outro").focus();
  } else {
    grupoOutro.style.display = "none";
    document.getElementById("canc-motivo-outro").value = "";
  }
}

async function confirmarCancelamentoModal() {
  const responsavel = document.getElementById("canc-responsavel").value.trim();
  const motivoSelect = document.getElementById("canc-motivo-select").value;
  const motivoOutro = document.getElementById("canc-motivo-outro").value.trim();

  if (!responsavel) {
    alert("Informe o nome de quem está cancelando a solicitação.");
    document.getElementById("canc-responsavel").focus();
    return;
  }

  if (!motivoSelect) {
    alert("Selecione o motivo do cancelamento.");
    document.getElementById("canc-motivo-select").focus();
    return;
  }

  if (motivoSelect === "OUTRO" && !motivoOutro) {
    alert("Descreva o motivo do cancelamento no campo de texto.");
    document.getElementById("canc-motivo-outro").focus();
    return;
  }

  const motivoFinal =
    motivoSelect === "OUTRO" ? `Outro: ${motivoOutro}` : motivoSelect;

  const botao = document.getElementById("btn-confirmar-cancelamento");
  botao.disabled = true;
  botao.textContent = "Cancelando...";

  try {
    const resposta = await portalFetchApi(URL_API_PLANILHA, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        acao: "atualizarStatus",
        protocolo: protocoloEmCancelamento,
        novoStatus: "Cancelada",
        motivoCancelamento: motivoFinal,
        responsavelCancelamento: responsavel,
      }),
    });

    const resultado = await resposta.json();
    if (resultado.sucesso) {
      const indice = cacheSolicitacoes.findIndex(
        (s) => s.protocolo === protocoloEmCancelamento
      );
      if (indice !== -1) {
        cacheSolicitacoes[indice].status = "Cancelada";
        cacheSolicitacoes[indice].motivoCancelamento = motivoFinal;
        cacheSolicitacoes[indice].responsavelCancelamento = responsavel;
      }

      document.getElementById("modal-cancelamento").close();
      renderizarTabela(false);
      alert(`Solicitação ${protocoloEmCancelamento} cancelada com sucesso.`);
    } else {
      alert("Erro ao cancelar na planilha: " + resultado.erro);
    }
  } catch (erro) {
    alert("Falha de conexão ao tentar cancelar a solicitação.");
  } finally {
    botao.disabled = false;
    botao.textContent = "Confirmar Cancelamento";
  }
}

async function reabrirSolicitacao(protocolo) {
  const sol = cacheSolicitacoes.find((s) => s.protocolo === protocolo);
  if (!sol) return;

  if (sol.tipo === "DEV" && obterEstornoVinculado(sol.protocolo)) {
    alert(
      "Esta devolução está vinculada a um estorno ativo e não pode ser reaberta. Cancele o estorno primeiro."
    );
    return;
  }

  if (
    sol.tipo === "EST" &&
    sol.status === "Cancelada" &&
    sol.protocoloDevolucao
  ) {
    const devJaOcupada = obterEstornoVinculado(
      sol.protocoloDevolucao,
      sol.protocolo
    );
    if (devJaOcupada) {
      alert(
        `Não é possível reabrir este estorno porque a devolução ${sol.protocoloDevolucao} já foi vinculada ao estorno ${devJaOcupada.protocolo}.`
      );
      return;
    }
  }

  const confirmar = confirm(
    `Deseja reabrir a solicitação ${protocolo} (atualmente "${sol.status}") e voltar o status para "Em andamento"?`
  );

  if (!confirmar) return;

  try {
    const resposta = await portalFetchApi(URL_API_PLANILHA, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        acao: "atualizarStatus",
        protocolo: protocolo,
        novoStatus: "Em andamento",
      }),
    });

    const resultado = await resposta.json();
    if (resultado.sucesso) {
      const indice = cacheSolicitacoes.findIndex(
        (s) => s.protocolo === protocolo
      );
      if (indice !== -1) {
        cacheSolicitacoes[indice].status = "Em andamento";
        delete cacheSolicitacoes[indice].motivoCancelamento;
        delete cacheSolicitacoes[indice].responsavelCancelamento;
      }
      renderizarTabela(false);
      alert(
        `Solicitação ${protocolo} reaberta! O status voltou para "Em andamento".`
      );
    } else {
      alert("Erro ao reabrir na planilha: " + resultado.erro);
    }
  } catch (erro) {
    alert("Falha de conexão ao tentar reabrir a solicitação.");
  }
}

