function definirFiltroFuncaoLancamento(funcao) {
  filtroFuncaoLancamento = funcao || "TODOS";

  document
    .querySelectorAll("#box-seletor-lancamento .pill-funcao")
    .forEach((btn) => {
      btn.classList.toggle(
        "ativo",
        btn.getAttribute("data-funcao") === filtroFuncaoLancamento
      );
    });

  abrirListaLancamento();
}

function renderizarOpcoesListaLancamento(termoBusca = "") {
  const listaEl = document.getElementById("lista-sugestoes-lancamento");
  const hiddenId = document.getElementById("entrega-entregador");
  if (!listaEl) return;

  const selecionadoId = hiddenId ? hiddenId.value : "";
  const termo = normalizarTextoBusca(termoBusca);

  const candidatos = entregadores
    .filter((e) => normalizarStatusEntregador(e.status) === "Ativo")
    .filter((e) => {
      if (
        filtroFuncaoLancamento !== "TODOS" &&
        e.funcao !== filtroFuncaoLancamento
      ) {
        return false;
      }
      if (!termo) return true;
      const nomeNorm = normalizarTextoBusca(e.nome);
      const chapaNorm = normalizarTextoBusca(e.chapa);
      const funcaoNorm = normalizarTextoBusca(e.funcao);
      return (
        nomeNorm.includes(termo) ||
        chapaNorm.includes(termo) ||
        funcaoNorm.includes(termo)
      );
    })
    .slice()
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  if (candidatos.length === 0) {
    listaEl.innerHTML = `
      <div class="item-sugestao-entregador" style="cursor: default; color: #64748b;">
        <span>Nenhum entregador ativo encontrado.</span>
      </div>
    `;
    return;
  }

  listaEl.innerHTML = candidatos
    .map((e) => {
      const classeSel = e.id === selecionadoId ? "selecionado" : "";
      return `
        <div
          class="item-sugestao-entregador ${classeSel}"
          onmousedown="event.preventDefault(); selecionarEntregadorLancamento('${e.id}')"
        >
          <div class="item-sugestao-principal">
            <strong>${escaparHTML(e.nome)}</strong>
            <small>${escaparHTML(e.funcao)} • CHAPA ${escaparHTML(e.chapa || "-")}</small>
          </div>
          <div class="item-sugestao-direita">
            ${formatarMoedaBR(e.tarifa)}/ent.
          </div>
        </div>
      `;
    })
    .join("");
}

function abrirListaLancamento() {
  const listaEl = document.getElementById("lista-sugestoes-lancamento");
  const inputBusca = document.getElementById("busca-entregador-lancamento");
  const hiddenId = document.getElementById("entrega-entregador");
  if (!listaEl || !inputBusca) return;

  const entAtual = entregadores.find((e) => e.id === (hiddenId && hiddenId.value));
  const termo =
    entAtual && inputBusca.value.trim() === entAtual.nome ? "" : inputBusca.value;

  renderizarOpcoesListaLancamento(termo);
  listaEl.classList.add("aberto");
}

function fecharListaLancamento() {
  const listaEl = document.getElementById("lista-sugestoes-lancamento");
  if (listaEl) listaEl.classList.remove("aberto");
}

function alternarListaLancamento() {
  const listaEl = document.getElementById("lista-sugestoes-lancamento");
  if (!listaEl) return;
  if (listaEl.classList.contains("aberto")) {
    fecharListaLancamento();
  } else {
    const inputBusca = document.getElementById("busca-entregador-lancamento");
    if (inputBusca) inputBusca.focus();
    abrirListaLancamento();
  }
}

function filtrarListaLancamento() {
  const listaEl = document.getElementById("lista-sugestoes-lancamento");
  const inputBusca = document.getElementById("busca-entregador-lancamento");
  const hiddenId = document.getElementById("entrega-entregador");
  if (!listaEl || !inputBusca) return;

  if (hiddenId) hiddenId.value = "";
  atualizarResumoEntregadorLancamento(null);
  atualizarPreviaComissao();

  renderizarOpcoesListaLancamento(inputBusca.value);
  listaEl.classList.add("aberto");
}

function selecionarEntregadorLancamento(idEntregador) {
  const hiddenId = document.getElementById("entrega-entregador");
  const inputBusca = document.getElementById("busca-entregador-lancamento");
  const ent = entregadores.find((e) => e.id === idEntregador);

  if (!ent) return;

  if (hiddenId) hiddenId.value = ent.id;
  if (inputBusca) inputBusca.value = ent.nome;

  atualizarResumoEntregadorLancamento(ent);
  atualizarPreviaComissao();
  fecharListaLancamento();

  const qtdInput = document.getElementById("entrega-quantidade");
  if (qtdInput) qtdInput.focus();
}

function limparSelecaoLancamento() {
  const hiddenId = document.getElementById("entrega-entregador");
  const inputBusca = document.getElementById("busca-entregador-lancamento");
  if (hiddenId) hiddenId.value = "";
  if (inputBusca) {
    inputBusca.value = "";
    inputBusca.focus();
  }
  atualizarResumoEntregadorLancamento(null);
  atualizarPreviaComissao();
  abrirListaLancamento();
}

function atualizarResumoEntregadorLancamento(ent) {
  const box = document.getElementById("resumo-entregador-lancamento");
  if (!box) return;

  if (!ent) {
    box.className = "cartao-entregador-escolhido vazio";
    box.innerHTML = `<span>Nenhum entregador selecionado.</span>`;
    return;
  }

  box.className = "cartao-entregador-escolhido";
  box.innerHTML = `
    <span><strong>${escaparHTML(ent.nome)}</strong> • ${escaparHTML(ent.funcao)} • CHAPA ${escaparHTML(ent.chapa || "-")}</span>
    <strong>${formatarMoedaBR(ent.tarifa)}/entrega</strong>
  `;
}

function renderizarOpcoesListaPDF(termoBusca = "") {
  const listaEl = document.getElementById("lista-sugestoes-pdf");
  const hiddenId = document.getElementById("pdf-entregador");
  if (!listaEl) return;

  const selecionadoId = (hiddenId && hiddenId.value) || "TODOS";
  const termo = normalizarTextoBusca(termoBusca);

  const todosOrdenados = entregadores
    .slice()
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .filter((e) => {
      if (!termo) return true;
      const nomeNorm = normalizarTextoBusca(e.nome);
      const chapaNorm = normalizarTextoBusca(e.chapa);
      const funcaoNorm = normalizarTextoBusca(e.funcao);
      return (
        nomeNorm.includes(termo) ||
        chapaNorm.includes(termo) ||
        funcaoNorm.includes(termo)
      );
    });

  let html = "";

  if (!termo || "todos os entregadores relatorio geral".includes(termo)) {
    const selTodos = selecionadoId === "TODOS" ? "selecionado" : "";
    html += `
      <div
        class="item-sugestao-entregador ${selTodos}"
        onmousedown="event.preventDefault(); selecionarEntregadorPDF('TODOS')"
      >
        <div class="item-sugestao-principal">
          <strong>Todos os Entregadores (Relatório Geral)</strong>
          <small>Consolidado completo de motoristas e ajudantes no período</small>
        </div>
        <div class="item-sugestao-direita" style="color: #0284c7;">
          Geral
        </div>
      </div>
    `;
  }

  if (todosOrdenados.length === 0 && !html) {
    html = `
      <div class="item-sugestao-entregador" style="cursor: default; color: #64748b;">
        <span>Nenhum entregador encontrado para "${escaparHTML(termoBusca)}".</span>
      </div>
    `;
  } else {
    html += todosOrdenados
      .map((e) => {
        const st = normalizarStatusEntregador(e.status);
        const tagInativo = st === "Inativo" ? " • [Inativo]" : "";
        const sel = e.id === selecionadoId ? "selecionado" : "";
        return `
          <div
            class="item-sugestao-entregador ${sel}"
            onmousedown="event.preventDefault(); selecionarEntregadorPDF('${e.id}')"
          >
            <div class="item-sugestao-principal">
              <strong>${escaparHTML(e.nome)}</strong>
              <small>${escaparHTML(e.funcao)} • CHAPA ${escaparHTML(e.chapa || "-")}${tagInativo}</small>
            </div>
            <div class="item-sugestao-direita">
              ${formatarMoedaBR(e.tarifa)}/ent.
            </div>
          </div>
        `;
      })
      .join("");
  }

  listaEl.innerHTML = html;
}

function abrirListaPDF(selecionarTexto = false) {
  const listaEl = document.getElementById("lista-sugestoes-pdf");
  const inputBusca = document.getElementById("busca-entregador-pdf");
  if (!listaEl || !inputBusca) return;

  renderizarOpcoesListaPDF("");
  listaEl.classList.add("aberto");

  if (selecionarTexto) {
    inputBusca.select();
  }
}

function fecharListaPDF() {
  const listaEl = document.getElementById("lista-sugestoes-pdf");
  const hiddenId = document.getElementById("pdf-entregador");
  const inputBusca = document.getElementById("busca-entregador-pdf");
  if (listaEl) listaEl.classList.remove("aberto");

  if (hiddenId && inputBusca) {
    const val = hiddenId.value || "TODOS";
    if (val === "TODOS") {
      inputBusca.value = "Todos os Entregadores (Relatório Geral)";
    } else {
      const ent = entregadores.find((e) => e.id === val);
      if (ent) {
        inputBusca.value = `${ent.nome} (${ent.funcao} • CHAPA ${ent.chapa || "-"})`;
      }
    }
  }
}

function alternarListaPDF() {
  const listaEl = document.getElementById("lista-sugestoes-pdf");
  if (!listaEl) return;
  if (listaEl.classList.contains("aberto")) {
    fecharListaPDF();
  } else {
    const inputBusca = document.getElementById("busca-entregador-pdf");
    if (inputBusca) inputBusca.focus();
    abrirListaPDF(true);
  }
}

function filtrarListaPDF() {
  const listaEl = document.getElementById("lista-sugestoes-pdf");
  const inputBusca = document.getElementById("busca-entregador-pdf");
  if (!listaEl || !inputBusca) return;

  renderizarOpcoesListaPDF(inputBusca.value);
  listaEl.classList.add("aberto");
}

function selecionarEntregadorPDF(idEntregador) {
  const hiddenId = document.getElementById("pdf-entregador");
  const inputBusca = document.getElementById("busca-entregador-pdf");
  if (!hiddenId || !inputBusca) return;

  if (!idEntregador || idEntregador === "TODOS") {
    hiddenId.value = "TODOS";
    inputBusca.value = "Todos os Entregadores (Relatório Geral)";
  } else {
    const ent = entregadores.find((e) => e.id === idEntregador);
    if (ent) {
      hiddenId.value = ent.id;
      inputBusca.value = `${ent.nome} (${ent.funcao} • CHAPA ${ent.chapa || "-"})`;
    }
  }

  const listaEl = document.getElementById("lista-sugestoes-pdf");
  if (listaEl) listaEl.classList.remove("aberto");
}

function sincronizarSeletoresEntregadores() {
  const hiddenLanc = document.getElementById("entrega-entregador");
  const inputLanc = document.getElementById("busca-entregador-lancamento");
  if (hiddenLanc && hiddenLanc.value) {
    const ent = entregadores.find(
      (e) =>
        e.id === hiddenLanc.value &&
        normalizarStatusEntregador(e.status) === "Ativo"
    );
    if (ent) {
      if (inputLanc && document.activeElement !== inputLanc) {
        inputLanc.value = ent.nome;
      }
      atualizarResumoEntregadorLancamento(ent);
    } else {
      hiddenLanc.value = "";
      if (inputLanc) inputLanc.value = "";
      atualizarResumoEntregadorLancamento(null);
    }
  } else {
    atualizarResumoEntregadorLancamento(null);
  }

  const listaLanc = document.getElementById("lista-sugestoes-lancamento");
  if (listaLanc && listaLanc.classList.contains("aberto")) {
    renderizarOpcoesListaLancamento(inputLanc ? inputLanc.value : "");
  }

  const hiddenPdf = document.getElementById("pdf-entregador");
  const inputPdf = document.getElementById("busca-entregador-pdf");
  if (hiddenPdf && inputPdf && document.activeElement !== inputPdf) {
    const valPdf = hiddenPdf.value || "TODOS";
    if (valPdf === "TODOS") {
      inputPdf.value = "Todos os Entregadores (Relatório Geral)";
    } else {
      const entPdf = entregadores.find((e) => e.id === valPdf);
      if (entPdf) {
        inputPdf.value = `${entPdf.nome} (${entPdf.funcao} • CHAPA ${entPdf.chapa || "-"})`;
      } else {
        hiddenPdf.value = "TODOS";
        inputPdf.value = "Todos os Entregadores (Relatório Geral)";
      }
    }
  }

  const listaPdf = document.getElementById("lista-sugestoes-pdf");
  if (listaPdf && listaPdf.classList.contains("aberto")) {
    renderizarOpcoesListaPDF(inputPdf ? inputPdf.value : "");
  }
}

function renderizarOpcoesListaEdicaoLanc(termoBusca = "") {
  const listaEl = document.getElementById("lista-sugestoes-edicao-lanc");
  const hiddenId = document.getElementById("edit-lanc-entregador-id");
  if (!listaEl) return;

  const selecionadoId = (hiddenId && hiddenId.value) || "";
  const termo = normalizarTextoBusca(termoBusca);

  const candidatos = entregadores
    .slice()
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
    .filter((e) => {
      if (!termo) return true;
      return (
        normalizarTextoBusca(e.nome).includes(termo) ||
        normalizarTextoBusca(e.chapa).includes(termo) ||
        normalizarTextoBusca(e.funcao).includes(termo)
      );
    });

  if (candidatos.length === 0) {
    listaEl.innerHTML = `
      <div class="item-sugestao-entregador" style="cursor: default; color: #64748b;">
        <span>Nenhum entregador cadastrado encontrado.</span>
      </div>
    `;
    return;
  }

  listaEl.innerHTML = candidatos
    .map((e) => {
      const st = normalizarStatusEntregador(e.status);
      const tagInativo = st === "Inativo" ? " • [Inativo]" : "";
      const sel = e.id === selecionadoId ? "selecionado" : "";
      return `
        <div
          class="item-sugestao-entregador ${sel}"
          onmousedown="event.preventDefault(); selecionarEntregadorEdicaoLanc('${e.id}')"
        >
          <div class="item-sugestao-principal">
            <strong>${escaparHTML(e.nome)}</strong>
            <small>${escaparHTML(e.funcao)} • CHAPA ${escaparHTML(e.chapa || "-")}${tagInativo}</small>
          </div>
          <div class="item-sugestao-direita">
            ${formatarMoedaBR(e.tarifa)}/ent.
          </div>
        </div>
      `;
    })
    .join("");
}

function abrirListaEdicaoLanc(selecionarTexto = false) {
  const listaEl = document.getElementById("lista-sugestoes-edicao-lanc");
  const inputBusca = document.getElementById("busca-entregador-edicao");
  if (!listaEl || !inputBusca) return;

  renderizarOpcoesListaEdicaoLanc("");
  listaEl.classList.add("aberto");
  if (selecionarTexto) inputBusca.select();
}

function fecharListaEdicaoLanc() {
  const listaEl = document.getElementById("lista-sugestoes-edicao-lanc");
  if (listaEl) listaEl.classList.remove("aberto");
}

function alternarListaEdicaoLanc() {
  const listaEl = document.getElementById("lista-sugestoes-edicao-lanc");
  if (!listaEl) return;
  if (listaEl.classList.contains("aberto")) {
    fecharListaEdicaoLanc();
  } else {
    const inputBusca = document.getElementById("busca-entregador-edicao");
    if (inputBusca) inputBusca.focus();
    abrirListaEdicaoLanc(true);
  }
}

function filtrarListaEdicaoLanc() {
  const listaEl = document.getElementById("lista-sugestoes-edicao-lanc");
  const inputBusca = document.getElementById("busca-entregador-edicao");
  if (!listaEl || !inputBusca) return;

  renderizarOpcoesListaEdicaoLanc(inputBusca.value);
  listaEl.classList.add("aberto");
}

function atualizarResumoEdicaoLanc(ent, lancamentoFallback = null) {
  const box = document.getElementById("resumo-entregador-edicao-lanc");
  if (!box) return;

  if (ent) {
    box.className = "cartao-entregador-escolhido";
    box.innerHTML = `
      <span><strong>Vinculado:</strong> ${escaparHTML(ent.nome)} • ${escaparHTML(ent.funcao)} • CHAPA ${escaparHTML(ent.chapa || "-")}</span>
      <strong>${formatarMoedaBR(ent.tarifa)}/ent.</strong>
    `;
    return;
  }

  box.className = "cartao-entregador-escolhido vazio";
  const nomeAntigo =
    (lancamentoFallback && lancamentoFallback.entregadorNome) || "Sem vínculo";
  box.innerHTML = `<span>Não vinculado a cadastro (atual: <strong>${escaparHTML(nomeAntigo)}</strong>). Selecione acima para vincular.</span>`;
}

function selecionarEntregadorEdicaoLanc(idEntregador) {
  const ent = entregadores.find((e) => e.id === idEntregador);
  if (!ent) return;

  document.getElementById("edit-lanc-entregador-id").value = ent.id;
  document.getElementById("busca-entregador-edicao").value =
    `${ent.nome} (${ent.funcao} • CHAPA ${ent.chapa || "-"})`;
  document.getElementById("edit-lanc-tarifa").value = formatarMoedaBR(ent.tarifa);

  atualizarResumoEdicaoLanc(ent);
  atualizarPreviaEdicaoLancamento();
  fecharListaEdicaoLanc();
}

