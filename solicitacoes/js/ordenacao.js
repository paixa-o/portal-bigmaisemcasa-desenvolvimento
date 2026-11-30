function parseDataSolicitacao(dataStr) {
  if (!dataStr) return 0;
  const texto = String(dataStr).trim();

  // Suporta formatos como "25/11/2026 às 15:38", "25/11/2026 15:38:00" ou "25/11/2026"
  const matchData = texto.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!matchData) {
    const timestampDireto = Date.parse(texto);
    return Number.isNaN(timestampDireto) ? 0 : timestampDireto;
  }

  const dia = parseInt(matchData[1], 10);
  const mes = parseInt(matchData[2], 10) - 1;
  const ano = parseInt(matchData[3], 10);

  const restoTexto = texto.slice(matchData.index + matchData[0].length);
  const matchHora = restoTexto.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);

  const hora = matchHora ? parseInt(matchHora[1], 10) : 0;
  const minuto = matchHora ? parseInt(matchHora[2], 10) : 0;
  const segundo = matchHora && matchHora[3] ? parseInt(matchHora[3], 10) : 0;

  return new Date(ano, mes, dia, hora, minuto, segundo).getTime() || 0;
}

function extrairNumeroSequencial(sol) {
  const origem = sol.id || sol.protocolo || "";
  const trechoFinal = String(origem).split("-").pop();
  return parseInt(String(trechoFinal || "").replace(/\D/g, ""), 10) || 0;
}

function ordenarSolicitacoesTabela(lista) {
  return [...lista].sort((a, b) => {
    // 1º critério: Data/hora de envio/solicitação (mais recente primeiro)
    const diffData =
      parseDataSolicitacao(b.dataSolicitacao) -
      parseDataSolicitacao(a.dataSolicitacao);
    if (diffData !== 0) return diffData;

    // 2º critério: Status
    const pesoA = PRIORIDADE_STATUS_TABELA[a.status] ?? 99;
    const pesoB = PRIORIDADE_STATUS_TABELA[b.status] ?? 99;
    if (pesoA !== pesoB) return pesoA - pesoB;

    // Desempate final: número sequencial do protocolo
    return extrairNumeroSequencial(b) - extrairNumeroSequencial(a);
  });
}

function verMaisSolicitacoes() {
  limiteExibicaoTabela += TAMANHO_LOTE_TABELA;
  renderizarTabela(false);
}

