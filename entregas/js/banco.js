function carregarDadosLocais() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_ENTREGADORES) || "[]");
    entregadores = Array.isArray(lista)
      ? lista.map((e) => ({
          ...e,
          tarifa: parseNumeroSeguro(e.tarifa),
          status: normalizarStatusEntregador(e.status),
        }))
      : [];
  } catch (e) {
    entregadores = [];
  }

  try {
    const listaLanc = JSON.parse(
      localStorage.getItem(CHAVE_LANCAMENTOS_ENTREGAS) || "[]"
    );
    lancamentosEntregas = Array.isArray(listaLanc)
      ? listaLanc.map((l) => {
          const tarifa = parseNumeroSeguro(l.tarifaUnitaria);
          const qtd = parseNumeroSeguro(l.quantidade);
          const com = parseNumeroSeguro(l.valorComissao);
          return {
            ...l,
            data: normalizarDataISO(l.data),
            tarifaUnitaria: tarifa,
            quantidade: qtd,
            valorComissao:
              com > 0 ? com : Number((tarifa * qtd).toFixed(2)),
          };
        })
      : [];
  } catch (e) {
    lancamentosEntregas = [];
  }
}

function salvarDadosLocais() {
  localStorage.setItem(CHAVE_ENTREGADORES, JSON.stringify(entregadores));
  localStorage.setItem(
    CHAVE_LANCAMENTOS_ENTREGAS,
    JSON.stringify(lancamentosEntregas)
  );
}

function atualizarStatusBanco(estado, texto) {
  const el = document.getElementById("status-banco-entregas");
  if (!el) return;
  el.className = "status-sincronizacao";
  if (estado) el.classList.add(estado);
  el.textContent = texto;
}

function copiarLinkMotorista() {
  const urlBase = window.location.href.replace(/[^/]*$/, "");
  const linkCompleto = window.location.protocol === "file:"
    ? `${urlBase}motorista/index.html`
    : `${urlBase}motorista/`;

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(linkCompleto).then(() => {
      alert(`Link mobile copiado para enviar aos motoristas:\n\n${linkCompleto}`);
    });
  } else {
    prompt("Copie o link abaixo para enviar aos motoristas:", linkCompleto);
  }
}

async function enviarRequisicaoBanco(payload) {
  if (typeof URL_API_PLANILHA === "undefined" || !URL_API_PLANILHA) {
    return null;
  }

  const resp = await portalFetchApi(URL_API_PLANILHA, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });

  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }

  return await resp.json();
}

async function sincronizarComBanco(exibirAlerta = false) {
  if (typeof URL_API_PLANILHA === "undefined" || !URL_API_PLANILHA) {
    atualizarStatusBanco("erro", "Banco: URL não configurada (modo local)");
    return;
  }

  atualizarStatusBanco("carregando", "Banco: sincronizando...");

  try {
    const separador = URL_API_PLANILHA.includes("?") ? "&" : "?";
    const url = `${URL_API_PLANILHA}${separador}acao=listarDadosEntregas&t=${Date.now()}`;
    const resp = await portalFetchApi(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

    const dados = await resp.json();
    if (!dados || dados.sucesso === false) {
      throw new Error((dados && dados.erro) || "Falha ao carregar dados.");
    }

    if (Array.isArray(dados.entregadores)) {
      entregadores = dados.entregadores.map((e) => ({
        id: String(e.id || "").trim(),
        nome: String(e.nome || "").trim(),
        chapa: String(e.chapa || "").trim(),
        funcao: String(e.funcao || "Motorista").trim(),
        tarifa: parseNumeroSeguro(e.tarifa),
        cpf: String(e.cpf || "").trim(),
        telefone: String(e.telefone || "").trim(),
        status: normalizarStatusEntregador(e.status),
      }));
    }

    if (Array.isArray(dados.lancamentos)) {
      lancamentosEntregas = dados.lancamentos.map((l) => {
        const tarifa = parseNumeroSeguro(l.tarifaUnitaria);
        const qtd = parseNumeroSeguro(l.quantidade);
        const com = parseNumeroSeguro(l.valorComissao);
        return {
          id: String(l.id || "").trim(),
          data: normalizarDataISO(l.data),
          loja: String(l.loja || "").trim(),
          entregadorId: String(l.entregadorId || "").trim(),
          entregadorNome: String(l.entregadorNome || "").trim(),
          entregadorChapa: String(l.entregadorChapa || "").trim(),
          funcao: String(l.funcao || "").trim(),
          tarifaUnitaria: tarifa,
          quantidade: qtd,
          valorComissao:
            com > 0 ? com : Number((tarifa * qtd).toFixed(2)),
          observacao: String(l.observacao || "").trim(),
          lancadoPor: String(l.lancadoPor || "Não identificado").trim(),
        };
      });
    }

    salvarDadosLocais();
    renderizarTudo();
    atualizarStatusBanco("ok", "Banco: sincronizado");
  } catch (erro) {
    console.warn("Aviso ao sincronizar entregas com o banco:", erro);
    atualizarStatusBanco("erro", "Banco: offline (usando cache local)");
    if (exibirAlerta) {
      alert(
        "Não foi possível conectar ao banco de dados agora. Verifique se o Apps Script está atualizado."
      );
    }
  }
}

