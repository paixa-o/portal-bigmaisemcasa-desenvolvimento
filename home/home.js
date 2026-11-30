
      const sessao = exigirAutenticacao("index.html");

      function renderizarModulosHome(sessaoAtual) {
        const grade = document.getElementById("grade-modulos-home");
        if (!grade || !sessaoAtual) return;

        const listaModulos =
          typeof MODULOS_PORTAL !== "undefined" ? MODULOS_PORTAL : [];

        const cardsVisiveis = listaModulos.filter(
          (m) => !m.permissao || possuiPermissao(m.permissao, sessaoAtual)
        );

        const chaveAtual = cardsVisiveis.map((c) => c.id).join("|");
        if (grade.dataset.modulosRenderizados === chaveAtual) {
          return false;
        }

        grade.dataset.modulosRenderizados = chaveAtual;
        grade.innerHTML = cardsVisiveis
          .map(
            (c) => `
              <a href="${c.href}" class="card-modulo">
                <strong>${c.titulo}</strong>
                <small>${c.descHome}</small>
              </a>
            `
          )
          .join("");
        return true;
      }

      if (sessao) {
        document.getElementById("nome-usuario-logado").textContent = sessao.nome;
        const lojasTexto =
          sessao.lojas && sessao.lojas.length > 0
            ? sessao.lojas.join(" • ")
            : "";
        document.getElementById("detalhe-usuario-logado").textContent =
          `${sessao.cargo}${lojasTexto ? ` — ${lojasTexto}` : ""}`;

        renderizarModulosHome(sessao);

        if (typeof sincronizarPerfisPlanilha === "function") {
          sincronizarPerfisPlanilha().then(() => {
            renderizarModulosHome(sessao);
          });
        }
      }

      const elVersaoHome = document.getElementById("versao-home");
      if (elVersaoHome && typeof VERSAO_PORTAL !== "undefined") {
        elVersaoHome.textContent = `Portal Bigmais em Casa • ${VERSAO_PORTAL}`;
      }
    