function limparCamposEntregadorModal() {
  const nome = document.getElementById("ent-nome");
  const chapa = document.getElementById("ent-chapa");
  const funcao = document.getElementById("ent-funcao");
  const status = document.getElementById("ent-status");
  const tarifa = document.getElementById("ent-tarifa");
  const cpf = document.getElementById("ent-cpf");
  const telefone = document.getElementById("ent-telefone");

  if (nome) nome.value = "";
  if (chapa) chapa.value = "";
  if (funcao) funcao.value = "Motorista";
  if (status) status.value = "Ativo";
  if (tarifa) tarifa.value = "";
  if (cpf) {
    cpf.value = "";
    cpf.setCustomValidity("");
  }
  if (telefone) telefone.value = "";
  if (nome) nome.focus();
}

function abrirModalEntregador(idEntregador = null) {
  const modal = document.getElementById("modal-entregador");
  const titulo = document.getElementById("titulo-modal-entregador");
  const campoId = document.getElementById("entregador-id-edicao");
  const nome = document.getElementById("ent-nome");
  const chapa = document.getElementById("ent-chapa");
  const funcao = document.getElementById("ent-funcao");
  const status = document.getElementById("ent-status");
  const tarifa = document.getElementById("ent-tarifa");
  const cpf = document.getElementById("ent-cpf");
  const telefone = document.getElementById("ent-telefone");

  if (!modal) return;

  if (cpf) cpf.setCustomValidity("");

  if (idEntregador) {
    const item = entregadores.find((e) => e.id === idEntregador);
    if (!item) return;

    titulo.textContent = "Editar Entregador";
    campoId.value = item.id;
    nome.value = item.nome;
    chapa.value = item.chapa;
    funcao.value = item.funcao;
    if (status) status.value = normalizarStatusEntregador(item.status);
    tarifa.value = formatarMoedaBR(item.tarifa);
    cpf.value = item.cpf;
    telefone.value = item.telefone;
  } else {
    titulo.textContent = "Cadastrar Entregador";
    campoId.value = "";
    nome.value = "";
    chapa.value = "";
    funcao.value = "Motorista";
    if (status) status.value = "Ativo";
    tarifa.value = "";
    cpf.value = "";
    telefone.value = "";
  }

  modal.classList.add("ativo");

  setTimeout(() => {
    if (nome) nome.focus();
  }, 40);
}

function fecharModalEntregador() {
  const modal = document.getElementById("modal-entregador");
  if (modal) modal.classList.remove("ativo");
}

async function salvarEntregador(evento) {
  if (evento) evento.preventDefault();

  const idEdicao = document.getElementById("entregador-id-edicao").value.trim();
  const nome = document.getElementById("ent-nome").value.trim();
  const chapa = document.getElementById("ent-chapa").value.trim();
  const funcao = document.getElementById("ent-funcao").value;
  const status = normalizarStatusEntregador(
    document.getElementById("ent-status").value
  );
  const tarifa = moedaParaNumero(document.getElementById("ent-tarifa").value);
  const campoCpf = document.getElementById("ent-cpf");
  const cpf = campoCpf.value.trim();
  const telefone = document.getElementById("ent-telefone").value.trim();
  const btnSalvar = document.getElementById("btn-salvar-entregador");

  if (!nome || !chapa || !cpf || !telefone || tarifa <= 0) {
    alert("Preencha todos os campos do entregador com uma tarifa maior que R$ 0,00.");
    return;
  }

  if (!validarCPFEntrega(cpf)) {
    campoCpf.setCustomValidity("CPF inválido. Verifique os números digitados.");
    campoCpf.reportValidity();
    return;
  }
  campoCpf.setCustomValidity("");

  const chapaDuplicada = entregadores.some(
    (e) =>
      e.chapa.toLowerCase() === chapa.toLowerCase() &&
      (!idEdicao || e.id !== idEdicao)
  );
  if (chapaDuplicada) {
    alert("Já existe outro entregador cadastrado com essa CHAPA.");
    return;
  }

  const idSalvo = idEdicao || "ENT-" + Date.now();
  const registro = {
    id: idSalvo,
    nome,
    chapa,
    funcao,
    tarifa,
    cpf,
    telefone,
    status,
  };

  if (btnSalvar) {
    btnSalvar.disabled = true;
    btnSalvar.textContent = "Salvando...";
  }

  if (idEdicao) {
    const idx = entregadores.findIndex((e) => e.id === idEdicao);
    if (idx !== -1) entregadores[idx] = registro;
  } else {
    entregadores.push(registro);
  }

  salvarDadosLocais();
  fecharModalEntregador();
  renderizarTudo();

  if (status === "Ativo") {
    selecionarEntregadorLancamento(idSalvo);
  }

  try {
    atualizarStatusBanco("carregando", "Banco: salvando entregador...");
    const resp = await enviarRequisicaoBanco({
      acao: "salvarEntregador",
      entregador: registro,
    });
    if (resp && resp.sucesso === false) {
      throw new Error(resp.erro || "Erro ao salvar entregador no banco.");
    }
    atualizarStatusBanco("ok", "Banco: entregador salvo");
  } catch (e) {
    console.warn("Erro ao salvar entregador no banco:", e);
    atualizarStatusBanco("erro", "Banco: erro ao salvar (mantido local)");
  } finally {
    if (btnSalvar) {
      btnSalvar.disabled = false;
      btnSalvar.textContent = "Salvar Entregador";
    }
  }
}

async function alternarStatusEntregador(idEntregador) {
  const idx = entregadores.findIndex((e) => e.id === idEntregador);
  if (idx === -1) return;

  const atual = entregadores[idx];
  const novoStatus =
    normalizarStatusEntregador(atual.status) === "Ativo" ? "Inativo" : "Ativo";

  const atualizado = {
    ...atual,
    status: novoStatus,
  };

  entregadores[idx] = atualizado;
  salvarDadosLocais();
  renderizarTudo();

  try {
    atualizarStatusBanco("carregando", "Banco: atualizando situação...");
    const resp = await enviarRequisicaoBanco({
      acao: "salvarEntregador",
      entregador: atualizado,
    });
    if (resp && resp.sucesso === false) {
      throw new Error(resp.erro || "Erro ao atualizar situação no banco.");
    }
    atualizarStatusBanco("ok", `Banco: entregador ${novoStatus.toLowerCase()}`);
  } catch (e) {
    console.warn("Erro ao atualizar situação no banco:", e);
    atualizarStatusBanco("erro", "Banco: erro ao atualizar (mantido local)");
  }
}

function renderizarTabelaEntregadores() {
  const tbody = document.getElementById("corpo-tabela-entregadores");
  if (!tbody) return;

  const filtroStatus =
    (document.getElementById("filtro-status-entregadores") &&
      document.getElementById("filtro-status-entregadores").value) ||
    "Ativo";
  const filtroFuncao =
    (document.getElementById("filtro-funcao-entregadores") &&
      document.getElementById("filtro-funcao-entregadores").value) ||
    "TODOS";
  const busca = normalizarTextoBusca(
    document.getElementById("filtro-busca-entregadores") &&
      document.getElementById("filtro-busca-entregadores").value
  );

  const filtrados = entregadores
    .filter((e) => {
      const statusAtual = normalizarStatusEntregador(e.status);
      if (filtroStatus !== "TODOS" && statusAtual !== filtroStatus) return false;
      if (filtroFuncao !== "TODOS" && e.funcao !== filtroFuncao) return false;
      if (busca) {
        const matchNome = normalizarTextoBusca(e.nome).includes(busca);
        const matchChapa = normalizarTextoBusca(e.chapa).includes(busca);
        const matchCpf = normalizarTextoBusca(e.cpf).includes(busca);
        if (!matchNome && !matchChapa && !matchCpf) return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / ITENS_POR_PAGINA));
  if (paginaEntregadores > totalPaginas) {
    paginaEntregadores = totalPaginas;
  }

  const inicio = (paginaEntregadores - 1) * ITENS_POR_PAGINA;
  const paginaAtualItens = filtrados.slice(inicio, inicio + ITENS_POR_PAGINA);

  if (paginaAtualItens.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" style="text-align: center; color: #64748b; padding: 18px;">
          Nenhum entregador encontrado para o filtro selecionado.
        </td>
      </tr>
    `;
    renderizarControlesPaginacao(
      "paginacao-entregadores",
      0,
      1,
      "mudarPaginaEntregadores"
    );
    return;
  }

  tbody.innerHTML = paginaAtualItens
    .map((e) => {
      const statusAtual = normalizarStatusEntregador(e.status);
      const classeFuncao =
        e.funcao === "Motorista"
          ? "badge-funcao-motorista"
          : "badge-funcao-ajudante";
      const classeStatus =
        statusAtual === "Ativo"
          ? "badge-status-ativo"
          : "badge-status-inativo";
      const textoBotaoStatus = statusAtual === "Ativo" ? "Inativar" : "Ativar";

      return `
      <tr>
        <td><strong>${escaparHTML(e.chapa || "-")}</strong></td>
        <td><strong>${escaparHTML(e.nome)}</strong></td>
        <td><span class="badge ${classeFuncao}">${escaparHTML(e.funcao)}</span></td>
        <td><span class="badge ${classeStatus}">${statusAtual}</span></td>
        <td>${escaparHTML(e.telefone || "-")}</td>
        <td>${escaparHTML(e.cpf || "-")}</td>
        <td><strong>${formatarMoedaBR(e.tarifa)}</strong></td>
        <td style="text-align: right; white-space: nowrap">
          <button
            type="button"
            class="btn-azul"
            style="padding: 5px 10px; font-size: 12px"
            onclick="abrirModalEntregador('${e.id}')"
          >
            Editar
          </button>
          <button
            type="button"
            class="btn-paginacao"
            style="padding: 5px 10px; font-size: 12px; margin-left: 4px"
            onclick="alternarStatusEntregador('${e.id}')"
          >
            ${textoBotaoStatus}
          </button>
        </td>
      </tr>
    `;
    })
    .join("");

  renderizarControlesPaginacao(
    "paginacao-entregadores",
    filtrados.length,
    paginaEntregadores,
    "mudarPaginaEntregadores"
  );
}

