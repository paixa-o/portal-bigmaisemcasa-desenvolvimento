function renderizarTudo() {
  preencherOperadorLogado();
  sincronizarSeletoresEntregadores();
  renderizarTabelaEntregadores();
  renderizarHistorico();
  atualizarPreviaComissao();
  atualizarKPIs();
}

function iniciarTelaEntregas() {
  if (typeof VERSAO_PORTAL !== "undefined") {
    const badge = document.getElementById("badge-versao-portal");
    const rodape = document.getElementById("versao-sistema");
    if (badge) badge.textContent = VERSAO_PORTAL;
    if (rodape) rodape.textContent = `Versão ${VERSAO_PORTAL}`;
  }

  carregarDadosLocais();

  const hojeISO = obterDataHojeISO();
  const primeiroDiaMesISO = obterPrimeiroDiaMesISO(hojeISO);
  const campoData = document.getElementById("entrega-data");
  const filtroInicio = document.getElementById("filtro-data-inicio");
  const filtroFim = document.getElementById("filtro-data-fim");
  const pdfInicio = document.getElementById("pdf-data-inicio");
  const pdfFim = document.getElementById("pdf-data-fim");
  const campoMesRH = document.getElementById("relatorio-mes");

  if (campoData) campoData.value = hojeISO;
  if (filtroInicio) filtroInicio.value = primeiroDiaMesISO;
  if (filtroFim) filtroFim.value = hojeISO;
  if (pdfInicio) pdfInicio.value = primeiroDiaMesISO;
  if (pdfFim) pdfFim.value = hojeISO;
  if (campoMesRH) campoMesRH.value = hojeISO.slice(0, 7);

  preencherOperadorLogado();
  renderizarTudo();
  sincronizarComBanco(false);
}

document.addEventListener("click", (e) => {
  const boxLanc = document.getElementById("box-seletor-lancamento");
  if (boxLanc && !boxLanc.contains(e.target)) {
    fecharListaLancamento();
  }

  const boxPdf = document.getElementById("box-seletor-pdf");
  if (boxPdf && !boxPdf.contains(e.target)) {
    fecharListaPDF();
  }

  const boxEditLanc = document.getElementById("box-seletor-edicao-lanc");
  if (boxEditLanc && !boxEditLanc.contains(e.target)) {
    fecharListaEdicaoLanc();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    fecharListaLancamento();
    fecharListaPDF();
    fecharListaEdicaoLanc();
    fecharModalEditarLancamento();
    fecharModalEntregador();
    fecharModalEmailComissao();
  }
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", iniciarTelaEntregas);
} else {
  iniciarTelaEntregas();
}
