function gerarRelatorioSetorPDF() {
  const { dataInicio, dataFim } = obterPeriodoRelatorioPDF();
  const lojaFiltro = document.getElementById("pdf-loja").value || "TODAS";
  const entregadorIdFiltro =
    document.getElementById("pdf-entregador").value || "TODOS";

  const registros = lancamentosEntregas
    .filter((l) => {
      if (dataInicio && l.data < dataInicio) return false;
      if (dataFim && l.data > dataFim) return false;
      if (lojaFiltro !== "TODAS" && l.loja !== lojaFiltro) return false;
      if (entregadorIdFiltro !== "TODOS" && l.entregadorId !== entregadorIdFiltro) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => a.data.localeCompare(b.data));

  if (registros.length === 0) {
    alert("Não há lançamentos de entregas para o período e filtro selecionados.");
    return;
  }

  const entIndividual =
    entregadorIdFiltro !== "TODOS"
      ? entregadores.find((e) => e.id === entregadorIdFiltro)
      : null;

  const tituloRelatorio = entIndividual
    ? `Relatório Individual de Entregas — ${entIndividual.nome} (CHAPA ${entIndividual.chapa || "-"})`
    : "Relatório Geral de Entregas do Setor";

  const periodoTexto = formatarDescricaoPeriodo(dataInicio, dataFim);
  const lojaTexto = lojaFiltro === "TODAS" ? "Todas as Lojas" : lojaFiltro;
  const sessao = typeof obterSessaoAtual === "function" ? obterSessaoAtual() : null;
  const emitidoPor = (sessao && sessao.nome) || "Portal Bigmais em Casa";
  const emitidoEm = new Date().toLocaleString("pt-BR");

  const mapaResumo = new Map();
  registros.forEach((r) => {
    const chave = r.entregadorId || `${r.entregadorChapa}-${r.entregadorNome}`;
    if (!mapaResumo.has(chave)) {
      mapaResumo.set(chave, {
        chapa: r.entregadorChapa,
        nome: r.entregadorNome,
        funcao: r.funcao,
        diasTrabalhados: new Set(),
        totalEntregas: 0,
        totalComissao: 0,
      });
    }
    const item = mapaResumo.get(chave);
    item.diasTrabalhados.add(r.data);
    item.totalEntregas += Number(r.quantidade) || 0;
    item.totalComissao = Number(
      (item.totalComissao + (Number(r.valorComissao) || 0)).toFixed(2)
    );
  });

  const resumoEntregadores = Array.from(mapaResumo.values());
  const totalGeralEntregas = registros.reduce(
    (acc, r) => acc + (Number(r.quantidade) || 0),
    0
  );
  const totalGeralComissao = Number(
    registros
      .reduce((acc, r) => acc + (Number(r.valorComissao) || 0), 0)
      .toFixed(2)
  );

  const linhasResumoHTML = resumoEntregadores
    .map(
      (item) => `
      <tr>
        <td>${escaparHTML(item.chapa || "-")}</td>
        <td><strong>${escaparHTML(item.nome)}</strong></td>
        <td>${escaparHTML(item.funcao)}</td>
        <td style="text-align: center">${item.diasTrabalhados.size}</td>
        <td style="text-align: center"><strong>${item.totalEntregas}</strong></td>
        <td style="text-align: right"><strong>${escaparHTML(formatarMoedaBR(item.totalComissao))}</strong></td>
      </tr>`
    )
    .join("");

  const linhasDetalhadasHTML = registros
    .map(
      (r) => `
      <tr>
        <td>${escaparHTML(formatarDataISOparaBR(r.data))}</td>
        <td>${escaparHTML(r.loja)}</td>
        <td>${escaparHTML(r.entregadorNome)} <small style="color:#64748b">(${escaparHTML(r.funcao)} • ${escaparHTML(r.entregadorChapa || "-")})</small></td>
        <td style="text-align: center"><strong>${r.quantidade}</strong></td>
        <td style="text-align: right">${escaparHTML(formatarMoedaBR(r.tarifaUnitaria))}</td>
        <td style="text-align: right"><strong>${escaparHTML(formatarMoedaBR(r.valorComissao))}</strong></td>
        <td>${escaparHTML(r.lancadoPor || "-")}</td>
        <td>${escaparHTML(r.observacao || "-")}</td>
      </tr>`
    )
    .join("");

  const janelaPDF = window.open("", "_blank", "width=1024,height=768");
  if (!janelaPDF) {
    alert("Permita pop-ups no navegador para abrir o relatório em PDF.");
    return;
  }

  const nomeArquivoSugerido = entIndividual
    ? `relatorio-setor-${slugTextoArquivo(entIndividual.nome)}-${dataInicio}-a-${dataFim}`
    : `relatorio-setor-geral-${dataInicio}-a-${dataFim}`;

  janelaPDF.document.write(`<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <title>${escaparHTML(nomeArquivoSugerido)}</title>
    <style>
      @page {
        size: A4 portrait;
        margin: 14mm;
      }
      * {
        box-sizing: border-box;
      }
      body {
        font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
        color: #1e293b;
        margin: 0;
        padding: 16px;
        background: #ffffff;
        font-size: 12px;
      }
      .topo-pdf {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 3px solid #d32f2f;
        padding-bottom: 12px;
        margin-bottom: 16px;
      }
      .topo-pdf h1 {
        margin: 0;
        font-size: 18px;
        color: #b71c1c;
      }
      .topo-pdf p {
        margin: 3px 0 0;
        font-size: 12px;
        color: #475569;
      }
      .meta-pdf {
        text-align: right;
        font-size: 11px;
        color: #475569;
        line-height: 1.5;
      }
      .barra-acao-pdf {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-bottom: 14px;
      }
      .btn-imprimir {
        background: #d32f2f;
        color: #ffffff;
        border: none;
        padding: 9px 16px;
        border-radius: 6px;
        font-weight: 700;
        cursor: pointer;
        font-size: 13px;
      }
      .cards-resumo {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
        margin-bottom: 18px;
      }
      .card-resumo {
        border: 1px solid #cbd5e1;
        border-left: 4px solid #d32f2f;
        border-radius: 6px;
        padding: 10px 12px;
        background: #f8fafc;
      }
      .card-resumo span {
        display: block;
        font-size: 11px;
        text-transform: uppercase;
        color: #64748b;
        font-weight: 700;
      }
      .card-resumo strong {
        display: block;
        font-size: 17px;
        color: #0f172a;
        margin-top: 3px;
      }
      h2 {
        font-size: 13.5px;
        color: #1e293b;
        border-left: 4px solid #d32f2f;
        padding-left: 8px;
        margin: 16px 0 8px;
        text-transform: uppercase;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 14px;
      }
      th {
        background: #f1f5f9;
        color: #1e293b;
        font-weight: 700;
        text-align: left;
        padding: 7px 8px;
        border: 1px solid #cbd5e1;
        font-size: 11px;
      }
      td {
        padding: 6px 8px;
        border: 1px solid #e2e8f0;
        font-size: 11.5px;
      }
      tr:nth-child(even) td {
        background: #f8fafc;
      }
      tfoot td {
        background: #fef2f2 !important;
        font-weight: 700;
        border-top: 2px solid #d32f2f;
      }
      .rodape-pdf {
        margin-top: 18px;
        padding-top: 8px;
        border-top: 1px solid #cbd5e1;
        display: flex;
        justify-content: space-between;
        font-size: 10.5px;
        color: #64748b;
      }
      @media print {
        .barra-acao-pdf {
          display: none !important;
        }
        body {
          padding: 0;
        }
      }
    </style>
  </head>
  <body>
    <div class="barra-acao-pdf">
      <button type="button" class="btn-imprimir" onclick="window.print()">
        Salvar em PDF / Imprimir
      </button>
    </div>

    <div class="topo-pdf">
      <div>
        <h1>Portal Bigmais em Casa</h1>
        <p><strong>${escaparHTML(tituloRelatorio)}</strong></p>
      </div>
      <div class="meta-pdf">
        <div><strong>Período:</strong> ${escaparHTML(periodoTexto)}</div>
        <div><strong>Unidade:</strong> ${escaparHTML(lojaTexto)}</div>
        <div><strong>Emitido em:</strong> ${escaparHTML(emitidoEm)}</div>
      </div>
    </div>

    <div class="cards-resumo">
      <div class="card-resumo">
        <span>Entregadores no Período</span>
        <strong>${resumoEntregadores.length}</strong>
      </div>
      <div class="card-resumo">
        <span>Total de Entregas</span>
        <strong>${totalGeralEntregas}</strong>
      </div>
      <div class="card-resumo">
        <span>Total de Comissão</span>
        <strong>${escaparHTML(formatarMoedaBR(totalGeralComissao))}</strong>
      </div>
    </div>

    <h2>Resumo Consolidado por Entregador</h2>
    <table>
      <thead>
        <tr>
          <th>CHAPA</th>
          <th>Nome</th>
          <th>Função</th>
          <th style="text-align: center">Dias</th>
          <th style="text-align: center">Total Entregas</th>
          <th style="text-align: right">Comissão Total</th>
        </tr>
      </thead>
      <tbody>
        ${linhasResumoHTML}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4">TOTAL GERAL DO PERÍODO</td>
          <td style="text-align: center">${totalGeralEntregas}</td>
          <td style="text-align: right">${escaparHTML(formatarMoedaBR(totalGeralComissao))}</td>
        </tr>
      </tfoot>
    </table>

    <h2>Detalhamento Diário dos Lançamentos</h2>
    <table>
      <thead>
        <tr>
          <th>Data</th>
          <th>Loja</th>
          <th>Entregador</th>
          <th style="text-align: center">Qtd.</th>
          <th style="text-align: right">Tarifa</th>
          <th style="text-align: right">Comissão</th>
          <th>Lançado por</th>
          <th>Observação</th>
        </tr>
      </thead>
      <tbody>
        ${linhasDetalhadasHTML}
      </tbody>
    </table>

    <div class="rodape-pdf">
      <span>Uso interno do setor • Portal Bigmais em Casa</span>
      <span>Emitido por: ${escaparHTML(emitidoPor)}</span>
    </div>

    <script>
      window.onload = function () {
        setTimeout(function () {
          window.print();
        }, 250);
      };
    <\/script>
  </body>
</html>`);
  janelaPDF.document.close();
}

function consolidarComissoesMesPorLoja(mesRef, lojaRef) {
  const mapa = new Map();

  const lancamentosFiltrados = lancamentosEntregas.filter((l) => {
    if (!(l.data || "").startsWith(mesRef)) return false;
    if (lojaRef !== "TODAS" && l.loja !== lojaRef) return false;
    return true;
  });

  lancamentosFiltrados.forEach((l) => {
    const chave = `${l.loja}__${l.entregadorId || `${l.entregadorChapa}-${l.entregadorNome}`}`;
    const cadastro = entregadores.find((e) => e.id === l.entregadorId);

    if (!mapa.has(chave)) {
      mapa.set(chave, {
        loja: l.loja,
        nome: (cadastro && cadastro.nome) || l.entregadorNome,
        chapa: (cadastro && cadastro.chapa) || l.entregadorChapa,
        funcao: (cadastro && cadastro.funcao) || l.funcao,
        cpf: (cadastro && cadastro.cpf) || "",
        tarifaUnitaria:
          cadastro && cadastro.tarifa != null
            ? cadastro.tarifa
            : l.tarifaUnitaria || 0,
        totalEntregas: 0,
        totalComissao: 0,
        lancadoPorSet: new Set(),
        lancamentosDetalhe: [],
      });
    }

    const item = mapa.get(chave);
    const operador = l.lancadoPor || "Não identificado";

    item.totalEntregas += Number(l.quantidade) || 0;
    item.totalComissao = Number(
      (item.totalComissao + (Number(l.valorComissao) || 0)).toFixed(2)
    );
    item.lancadoPorSet.add(operador);
    item.lancamentosDetalhe.push({
      data: l.data,
      loja: l.loja,
      quantidade: Number(l.quantidade) || 0,
      tarifaUnitaria: Number(l.tarifaUnitaria) || item.tarifaUnitaria,
      valorComissao: Number(l.valorComissao) || 0,
      lancadoPor: operador,
      observacao: l.observacao || "",
    });
  });

  return Array.from(mapa.values())
    .map((item) => ({
      ...item,
      lancadoPor: Array.from(item.lancadoPorSet).join(", "),
    }))
    .sort((a, b) => {
      const cmpLoja = a.loja.localeCompare(b.loja, "pt-BR");
      if (cmpLoja !== 0) return cmpLoja;
      return a.nome.localeCompare(b.nome, "pt-BR");
    });
}

function montarMensagemSimplesEmail(mesRef, lojaRef, itensConsolidados) {
  const totalEntregas = itensConsolidados.reduce(
    (acc, i) => acc + i.totalEntregas,
    0
  );
  const totalComissao = itensConsolidados.reduce(
    (acc, i) => acc + i.totalComissao,
    0
  );

  const descricaoLoja =
    lojaRef === "TODAS" ? "Loja 8 - Vila Isa e Loja 9 - São Pedro" : lojaRef;

  let resumoPorLojaTexto = "";
  if (lojaRef === "TODAS") {
    const lojasUnicas = ["Loja 8 - Vila Isa", "Loja 9 - São Pedro"];
    const linhasLojas = lojasUnicas.map((lj) => {
      const itensLj = itensConsolidados.filter((i) => i.loja === lj);
      const entLj = itensLj.reduce((acc, i) => acc + i.totalEntregas, 0);
      const comLj = itensLj.reduce((acc, i) => acc + i.totalComissao, 0);
      return `  • ${lj}: ${entLj} entregas | ${formatarMoedaBR(comLj)}`;
    });
    resumoPorLojaTexto = `\nDetalhamento por unidade:\n${linhasLojas.join("\n")}\n`;
  }

  const assunto = `Relatório de Comissão de Entregas (Excel) - ${descricaoLoja} - Competência ${mesRef}`;
  const corpo = `Olá,

Segue em anexo a planilha em Excel (.xlsx) com o relatório mensal de comissão de entregas referente à competência ${mesRef} (${descricaoLoja}).

Resumo do período:
- Registros consolidados: ${itensConsolidados.length}
- Total de entregas: ${totalEntregas}
- Valor total de comissão: ${formatarMoedaBR(totalComissao)}${resumoPorLojaTexto}
Atenciosamente,`;

  return { assunto, corpo };
}

function atualizarPreviaRelatorioRH() {
  const elMes = document.getElementById("relatorio-mes");
  const elLoja = document.getElementById("relatorio-loja");
  const mesRef = (elMes && elMes.value) || obterDataHojeISO().slice(0, 7);
  const lojaRef = (elLoja && elLoja.value) || "TODAS";

  const consolidado = consolidarComissoesMesPorLoja(mesRef, lojaRef);
  const res = montarMensagemSimplesEmail(mesRef, lojaRef, consolidado);

  const descricaoLoja =
    lojaRef === "TODAS" ? "Todas as Lojas (Loja 8 + Loja 9)" : lojaRef;
  const elTitulo = document.getElementById("titulo-modal-email-comissao");
  const elAssunto = document.getElementById("email-comissao-assunto");
  const elCorpo = document.getElementById("email-comissao-corpo");

  if (elTitulo) {
    elTitulo.textContent = `Mensagem de E-mail — ${descricaoLoja} (${mesRef})`;
  }
  if (elAssunto) elAssunto.value = res.assunto;
  if (elCorpo) elCorpo.value = res.corpo;
}

function gerarEbaixarRelatorioExcel() {
  const mesRef = document.getElementById("relatorio-mes").value;
  const lojaRef = document.getElementById("relatorio-loja").value;

  if (!lojaRef || !mesRef) {
    alert("Selecione a loja e o mês de referência para gerar a planilha.");
    return;
  }

  if (typeof XLSX === "undefined") {
    alert("Biblioteca Excel ainda não carregou. Recarregue a página e tente novamente.");
    return;
  }

  const consolidado = consolidarComissoesMesPorLoja(mesRef, lojaRef);
  if (consolidado.length === 0) {
    alert(
      `Não há lançamentos de entregas registrados na competência ${mesRef} para o filtro selecionado.`
    );
    return;
  }

  const wb = XLSX.utils.book_new();

  const linhasResumo = consolidado.map((i) => ({
    Competencia: mesRef,
    Loja: i.loja,
    CHAPA: i.chapa,
    Nome: i.nome,
    Funcao: i.funcao,
    CPF: i.cpf,
    Qtd_Entregas: i.totalEntregas,
    Tarifa_Unitaria: Number(i.tarifaUnitaria || 0),
    Valor_Comissao: Number(i.totalComissao || 0),
    Lancado_Por: i.lancadoPor,
  }));

  const totalEntregas = consolidado.reduce((acc, i) => acc + i.totalEntregas, 0);
  const totalComissao = Number(
    consolidado.reduce((acc, i) => acc + i.totalComissao, 0).toFixed(2)
  );

  linhasResumo.push({
    Competencia: "TOTAL GERAL",
    Loja: lojaRef === "TODAS" ? "Loja 8 + Loja 9" : lojaRef,
    CHAPA: "",
    Nome: "",
    Funcao: "",
    CPF: "",
    Qtd_Entregas: totalEntregas,
    Tarifa_Unitaria: null,
    Valor_Comissao: totalComissao,
    Lancado_Por: "",
  });

  const wsResumo = XLSX.utils.json_to_sheet(linhasResumo);
  wsResumo["!cols"] = [
    { wch: 14 },
    { wch: 22 },
    { wch: 12 },
    { wch: 32 },
    { wch: 14 },
    { wch: 16 },
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsResumo, "Resumo_RH");

  const linhasDiarias = [];
  consolidado.forEach((i) => {
    i.lancamentosDetalhe.forEach((d) => {
      linhasDiarias.push({
        Data: formatarDataISOparaBR(d.data),
        Loja: d.loja,
        CHAPA: i.chapa,
        Nome: i.nome,
        Funcao: i.funcao,
        Qtd_Entregas: d.quantidade,
        Tarifa_Unitaria: Number(d.tarifaUnitaria || 0),
        Valor_Comissao: Number(d.valorComissao || 0),
        Lancado_Por: d.lancadoPor,
        Observacao: d.observacao,
      });
    });
  });

  const wsDiario = XLSX.utils.json_to_sheet(linhasDiarias);
  wsDiario["!cols"] = [
    { wch: 13 },
    { wch: 22 },
    { wch: 12 },
    { wch: 32 },
    { wch: 14 },
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 24 },
    { wch: 30 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDiario, "Detalhamento_Diario");

  const sufixoArquivo =
    lojaRef === "TODAS" ? "todas-as-lojas" : slugTextoArquivo(lojaRef);
  XLSX.writeFile(wb, `comissao-entregas-${sufixoArquivo}-${mesRef}.xlsx`);

  abrirModalEmailRelatorio();
}

function abrirModalEmailRelatorio() {
  atualizarPreviaRelatorioRH();
  const btn = document.getElementById("btn-copiar-email-comissao");
  if (btn) btn.textContent = "Copiar Mensagem";
  const modal = document.getElementById("modal-email-comissao");
  if (modal) modal.classList.add("ativo");
}

function fecharModalEmailComissao() {
  const modal = document.getElementById("modal-email-comissao");
  if (modal) modal.classList.remove("ativo");
}

async function copiarMensagemComissao() {
  const assunto = document.getElementById("email-comissao-assunto").value;
  const corpo = document.getElementById("email-comissao-corpo").value;
  const texto = `Assunto: ${assunto}\n\n${corpo}`;

  try {
    await navigator.clipboard.writeText(texto);
    const btn = document.getElementById("btn-copiar-email-comissao");
    btn.textContent = "✓ Copiado!";
    setTimeout(() => {
      btn.textContent = "Copiar Mensagem";
    }, 2000);
  } catch (e) {
    document.getElementById("email-comissao-corpo").select();
    document.execCommand("copy");
  }
}

