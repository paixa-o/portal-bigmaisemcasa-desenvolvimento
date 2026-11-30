function preencherOperadorLogado() {
  if (typeof preencherDadosUsuarioLogado === "function") {
    preencherDadosUsuarioLogado({
      seletoresSolicitante: ["#entrega-lancado-por"],
      seletoresLoja: ["#entrega-loja"],
      somenteSeVazio: false,
    });
  }

  const campoOperador = document.getElementById("entrega-lancado-por");
  if (campoOperador && !campoOperador.value && typeof obterSessaoAtual === "function") {
    const sessao = obterSessaoAtual();
    if (sessao && sessao.nome) {
      campoOperador.value = sessao.nome;
    }
  }
}

function renderizarControlesPaginacao(
  containerId,
  totalItens,
  paginaAtual,
  fnMudarPagina
) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (totalItens === 0) {
    container.innerHTML = "";
    return;
  }

  const totalPaginas = Math.max(1, Math.ceil(totalItens / ITENS_POR_PAGINA));
  const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA + 1;
  const fim = Math.min(paginaAtual * ITENS_POR_PAGINA, totalItens);

  container.innerHTML = `
    <span>Mostrando <strong>${inicio}–${fim}</strong> de <strong>${totalItens}</strong> registros (10 por página)</span>
    <div class="controles-paginacao">
      <button
        type="button"
        class="btn-paginacao"
        ${paginaAtual <= 1 ? "disabled" : ""}
        onclick="${fnMudarPagina}(${paginaAtual - 1})"
      >
        ← Anterior
      </button>
      <span>Página <strong>${paginaAtual}</strong> de <strong>${totalPaginas}</strong></span>
      <button
        type="button"
        class="btn-paginacao"
        ${paginaAtual >= totalPaginas ? "disabled" : ""}
        onclick="${fnMudarPagina}(${paginaAtual + 1})"
      >
        Próxima →
      </button>
    </div>
  `;
}

function mudarPaginaEntregadores(novaPagina) {
  paginaEntregadores = Math.max(1, novaPagina);
  renderizarTabelaEntregadores();
}

function mudarPaginaHistorico(novaPagina) {
  paginaHistorico = Math.max(1, novaPagina);
  renderizarHistorico();
}

