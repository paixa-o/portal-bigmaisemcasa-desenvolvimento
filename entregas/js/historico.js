function obterPeriodoSelecionado() {
  const elInicio = document.getElementById("filtro-data-inicio");
  const elFim = document.getElementById("filtro-data-fim");
  const hoje = obterDataHojeISO();

  let dataInicio = (elInicio && elInicio.value) || obterPrimeiroDiaMesISO(hoje);
  let dataFim = (elFim && elFim.value) || hoje;

  if (dataInicio && dataFim && dataInicio > dataFim) {
    const temp = dataInicio;
    dataInicio = dataFim;
    dataFim = temp;
    if (elInicio) elInicio.value = dataInicio;
    if (elFim) elFim.value = dataFim;
  }

  return { dataInicio, dataFim };
}

function obterPeriodoRelatorioPDF() {
  const elInicio = document.getElementById("pdf-data-inicio");
  const elFim = document.getElementById("pdf-data-fim");
  const hoje = obterDataHojeISO();

  let dataInicio = (elInicio && elInicio.value) || obterPrimeiroDiaMesISO(hoje);
  let dataFim = (elFim && elFim.value) || hoje;

  if (dataInicio && dataFim && dataInicio > dataFim) {
    const temp = dataInicio;
    dataInicio = dataFim;
    dataFim = temp;
    if (elInicio) elInicio.value = dataInicio;
    if (elFim) elFim.value = dataFim;
  }

  return { dataInicio, dataFim };
}

function formatarDescricaoPeriodo(dataInicio, dataFim) {
  const iniBR = formatarDataISOparaBR(dataInicio);
  const fimBR = formatarDataISOparaBR(dataFim);
  return iniBR === fimBR ? iniBR : `${iniBR} a ${fimBR}`;
}

function aoAlterarPeriodoFiltro() {
  paginaHistorico = 1;
  renderizarHistorico();
  atualizarKPIs();
}

function aoAlterarLojaFiltro() {
  const lojaFiltro = document.getElementById("filtro-loja-historico").value;
  const pdfLoja = document.getElementById("pdf-loja");
  if (pdfLoja) {
    pdfLoja.value = lojaFiltro;
  }
  paginaHistorico = 1;
  renderizarHistorico();
}

function calcularTotaisPorDia() {
  const totaisDia = {};
  lancamentosEntregas.forEach((l) => {
    if (!totaisDia[l.data]) {
      totaisDia[l.data] = { entregas: 0, comissao: 0 };
    }
    totaisDia[l.data].entregas += Number(l.quantidade) || 0;
    totaisDia[l.data].comissao += Number(l.valorComissao) || 0;
  });
  return totaisDia;
}

function renderizarHistorico() {
  const tbody = document.getElementById("corpo-tabela-historico");
  if (!tbody) return;

  const { dataInicio, dataFim } = obterPeriodoSelecionado();
  const lojaFiltro = document.getElementById("filtro-loja-historico").value;
  const funcaoFiltro = document.getElementById("filtro-funcao-historico").value;
  const ordemData =
    (document.getElementById("ordem-data-historico") &&
      document.getElementById("ordem-data-historico").value) ||
    "DESC";
  const busca = normalizarTextoBusca(
    document.getElementById("filtro-busca-historico") &&
      document.getElementById("filtro-busca-historico").value
  );

  const totaisDia = calcularTotaisPorDia();

  const filtrados = lancamentosEntregas
    .filter((l) => {
      if (dataInicio && l.data < dataInicio) return false;
      if (dataFim && l.data > dataFim) return false;
      if (lojaFiltro !== "TODAS" && l.loja !== lojaFiltro) return false;
      if (funcaoFiltro !== "TODOS" && l.funcao !== funcaoFiltro) return false;
      if (busca) {
        const matchNome = normalizarTextoBusca(l.entregadorNome).includes(busca);
        const matchChapa = normalizarTextoBusca(l.entregadorChapa).includes(busca);
        if (!matchNome && !matchChapa) return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => {
      const cmpData = (a.data || "").localeCompare(b.data || "");
      if (cmpData !== 0) {
        return ordemData === "ASC" ? cmpData : -cmpData;
      }
      return (a.entregadorNome || "").localeCompare(
        b.entregadorNome || "",
        "pt-BR"
      );
    });

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / ITENS_POR_PAGINA));
  if (paginaHistorico > totalPaginas) {
    paginaHistorico = totalPaginas;
  }

  const inicio = (paginaHistorico - 1) * ITENS_POR_PAGINA;
  const paginaAtualItens = filtrados.slice(inicio, inicio + ITENS_POR_PAGINA);

  if (paginaAtualItens.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; color: #64748b; padding: 18px;">
          Nenhum lançamento encontrado no período selecionado.
        </td>
      </tr>
    `;
    renderizarControlesPaginacao(
      "paginacao-historico",
      0,
      1,
      "mudarPaginaHistorico"
    );
    return;
  }

  tbody.innerHTML = paginaAtualItens
    .map((l) => {
      const resumoDia = totaisDia[l.data] || { entregas: 0, comissao: 0 };
      const responsavel = l.lancadoPor || "Não identificado";
      const cadastroVinculado = entregadores.find(
        (e) => e.id === l.entregadorId
      );
      const chapaExibir =
        (cadastroVinculado && cadastroVinculado.chapa) ||
        l.entregadorChapa ||
        "-";
      const tagSemVinculo =
        !cadastroVinculado || !chapaExibir || chapaExibir === "-"
          ? `<span class="badge-vinculo-pendente" title="Clique em Editar para vincular ao cadastro">Vincular</span>`
          : "";

      return `
        <tr>
          <td><strong>${formatarDataISOparaBR(l.data)}</strong></td>
          <td>
            <strong>${escaparHTML(l.entregadorNome)}</strong>${tagSemVinculo}<br>
            <small style="color: #64748b;">${escaparHTML(l.funcao)} • CHAPA ${escaparHTML(chapaExibir)} • ${escaparHTML(l.loja)}</small>
          </td>
          <td><strong>${l.quantidade}</strong></td>
          <td>${formatarMoedaBR(l.valorComissao)}</td>
          <td><strong>${formatarMoedaBR(resumoDia.comissao)}</strong></td>
          <td><small style="color: #334155; font-weight: 600;">${escaparHTML(responsavel)}</small></td>
          <td style="text-align: right; white-space: nowrap">
            <button
              type="button"
              class="btn-azul"
              style="padding: 5px 10px; font-size: 12px; margin-right: 4px"
              onclick="abrirModalEditarLancamento('${l.id}')"
            >
              Editar
            </button>
            <button
              type="button"
              class="btn-remover"
              onclick="excluirLancamentoEntrega('${l.id}')"
            >
              Excluir
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  renderizarControlesPaginacao(
    "paginacao-historico",
    filtrados.length,
    paginaHistorico,
    "mudarPaginaHistorico"
  );
}

function atualizarKPIs() {
  const elData = document.getElementById("entrega-data");
  const dataRef = (elData && elData.value) || obterDataHojeISO();
  const { dataInicio, dataFim } = obterPeriodoSelecionado();

  let entregasDia = 0;
  let comissaoDia = 0;
  let comissaoPeriodo = 0;

  lancamentosEntregas.forEach((l) => {
    const qtd = Number(l.quantidade) || 0;
    const com = Number(l.valorComissao) || 0;
    const funcaoNorm = normalizarTextoBusca(l.funcao);

    if (l.data === dataRef) {
      if (funcaoNorm !== "ajudante") {
        entregasDia += qtd;
      }
      comissaoDia += com;
    }
    if ((!dataInicio || l.data >= dataInicio) && (!dataFim || l.data <= dataFim)) {
      comissaoPeriodo += com;
    }
  });

  const totalAtivos = entregadores.filter(
    (e) => normalizarStatusEntregador(e.status) === "Ativo"
  ).length;

  document.getElementById("kpi-entregas-dia").textContent = String(entregasDia);
  document.getElementById("kpi-comissao-dia").textContent =
    formatarMoedaBR(comissaoDia);
  document.getElementById("kpi-comissao-periodo").textContent =
    formatarMoedaBR(comissaoPeriodo);
  document.getElementById("kpi-total-entregadores").textContent = String(
    totalAtivos
  );
}

