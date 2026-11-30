async function carregarSolicitacoesDaPlanilha() {
  const corpoTabela = document.getElementById("corpo-tabela-solicitacoes");
  if (!corpoTabela) return;

  limiteExibicaoTabela = TAMANHO_LOTE_TABELA;

  if (
    typeof URL_API_PLANILHA === "undefined" ||
    !URL_API_PLANILHA.startsWith("http")
  ) {
    corpoTabela.innerHTML =
      '<tr><td colspan="9" style="text-align:center; padding:25px; color:#d32f2f;">Configure a URL da Planilha Google no arquivo <strong>global/js/config.js</strong>.</td></tr>';
    return;
  }

  corpoTabela.innerHTML =
    '<tr><td colspan="9" style="text-align:center; padding:25px; color:#64748b;">Sincronizando solicitações com a Planilha Google...</td></tr>';

  try {
    const separador = URL_API_PLANILHA.includes("?") ? "&" : "?";
    const resposta = await portalFetchApi(`${URL_API_PLANILHA}${separador}t=${Date.now()}`);

    if (!resposta.ok) {
      throw new Error(`HTTP ${resposta.status} (${resposta.statusText})`);
    }

    const texto = await resposta.text();
    let dados;
    try {
      dados = JSON.parse(texto);
    } catch (e) {
      throw new Error(
        "Resposta não é JSON válido. Verifique se a URL em global/js/config.js está correta e publicada como 'Qualquer pessoa'."
      );
    }

    if (dados.sucesso) {
      cacheSolicitacoes = Array.isArray(dados.solicitacoes)
        ? dados.solicitacoes
        : [];
      renderizarTabela(true);
    } else {
      throw new Error(dados.erro || "Erro desconhecido retornado pela planilha.");
    }
  } catch (erro) {
    console.error("Erro detalhado ao carregar planilha:", erro);
    const msgSegura = String(erro.message || erro)
      .replace(/&/g, "&")
      .replace(/</g, "<")
      .replace(/>/g, ">");
    corpoTabela.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:25px; color:#dc2626;">
      <strong>Não foi possível conectar à Planilha Google.</strong><br>
      <small style="color:#475569;">Motivo técnico: ${msgSegura}</small>
    </td></tr>`;
  }
}

