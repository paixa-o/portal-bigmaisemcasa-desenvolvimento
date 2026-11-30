
      let modoCadastroPrimeiroAcesso = false;
      const mapaUsuariosDisponiveis = new Map();

      if (typeof obterSessaoAtual === "function" && obterSessaoAtual()) {
        window.location.replace("home.html");
      }

      const elVersaoLogin = document.getElementById("versao-login");
      if (elVersaoLogin && typeof VERSAO_PORTAL !== "undefined") {
        elVersaoLogin.textContent = `Versão ${VERSAO_PORTAL}`;
      }

      const selectUsuario = document.getElementById("select-usuario");

      function registrarUsuarioNoMapa(item) {
        const id = String(item.id || item.usuarioId || item.login || "")
          .trim()
          .toLowerCase();
        if (!id) return;

        if (String(item.status || "Ativo").toLowerCase() === "inativo") {
          mapaUsuariosDisponiveis.delete(id);
          return;
        }

        const existente = mapaUsuariosDisponiveis.get(id);
        const nome = String(item.nome || existente?.nome || id).trim();
        const cargo = String(item.cargo || existente?.cargo || "Operador").trim();
        const lojas = Array.isArray(item.lojas)
          ? item.lojas
          : String(item.lojas || "")
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

        mapaUsuariosDisponiveis.set(id, {
          id,
          nome,
          cargo,
          lojas: lojas.length > 0 ? lojas : existente?.lojas || [],
          rotulo: item.rotulo || `${nome} (${cargo})`,
        });
      }

      function obterUsuarioPorId(usuarioId) {
        const id = String(usuarioId || "").trim().toLowerCase();
        if (mapaUsuariosDisponiveis.has(id)) {
          return mapaUsuariosDisponiveis.get(id);
        }
        return typeof obterUsuarioConfig === "function"
          ? obterUsuarioConfig(usuarioId)
          : null;
      }

      async function carregarUsuariosLogin() {
        mapaUsuariosDisponiveis.clear();

        if (typeof USUARIOS_PREDEFINIDOS !== "undefined") {
          USUARIOS_PREDEFINIDOS.forEach((u) => registrarUsuarioNoMapa(u));
        }

        try {
          if (typeof listarUsuariosPlanilha === "function") {
            const res = await listarUsuariosPlanilha();
            if (res && res.sucesso && Array.isArray(res.usuarios)) {
              res.usuarios.forEach((u) => registrarUsuarioNoMapa(u));
            }
          }
        } catch (e) {
          // Mantém os usuários predefinidos caso a planilha não responda
        }

        selectUsuario.innerHTML =
          '<option value="">Selecione um usuário...</option>';
        Array.from(mapaUsuariosDisponiveis.values()).forEach((u) => {
          const opt = document.createElement("option");
          opt.value = u.id;
          opt.textContent = u.rotulo;
          selectUsuario.appendChild(opt);
        });
      }

      carregarUsuariosLogin();

      function mostrarErro(msg) {
        const elSucesso = document.getElementById("mensagem-sucesso");
        elSucesso.textContent = "";
        elSucesso.style.display = "none";

        const el = document.getElementById("mensagem-erro");
        el.textContent = msg;
        el.style.display = "block";
      }

      function mostrarSucesso(msg) {
        const elErro = document.getElementById("mensagem-erro");
        elErro.textContent = "";
        elErro.style.display = "none";

        const el = document.getElementById("mensagem-sucesso");
        el.textContent = msg;
        el.style.display = "block";
      }

      function limparMensagens() {
        const elErro = document.getElementById("mensagem-erro");
        const elSucesso = document.getElementById("mensagem-sucesso");
        elErro.textContent = "";
        elErro.style.display = "none";
        elSucesso.textContent = "";
        elSucesso.style.display = "none";
      }

      function definirModoCadastro(ativar) {
        modoCadastroPrimeiroAcesso = ativar;
        document.getElementById("aviso-primeiro-acesso").style.display = ativar
          ? "block"
          : "none";
        document.getElementById("grupo-senha-login").style.display = ativar
          ? "none"
          : "flex";
        document.getElementById("grupo-cadastro-senha").style.display = ativar
          ? "block"
          : "none";
        document.getElementById("btn-submit-login").textContent = ativar
          ? "Cadastrar Senha e Entrar"
          : "Entrar";

        document.getElementById("input-senha").value = "";
        document.getElementById("input-nova-senha").value = "";
        document.getElementById("input-confirmar-senha").value = "";
      }

      async function aoSelecionarUsuario() {
        limparMensagens();
        const usuarioId = selectUsuario.value;
        definirModoCadastro(false);

        if (!usuarioId) return;

        const btn = document.getElementById("btn-submit-login");
        btn.disabled = true;
        btn.textContent = "Verificando usuário...";

        try {
          const res = await consultarStatusUsuarioPlanilha(usuarioId);
          if (!res.sucesso) {
            throw new Error(res.erro || "Falha ao consultar usuário.");
          }

          if (!res.cadastrado) {
            definirModoCadastro(true);
            document.getElementById("input-nova-senha").focus();
          } else {
            definirModoCadastro(false);
            document.getElementById("input-senha").focus();
          }
        } catch (err) {
          mostrarErro(
            "Não foi possível consultar o status do usuário na Planilha Google. Verifique a conexão e a API."
          );
          btn.textContent = "Entrar";
        } finally {
          btn.disabled = false;
        }
      }

      async function aoSolicitarResetSenha() {
        limparMensagens();
        const usuarioId = selectUsuario.value;
        if (!usuarioId) {
          mostrarErro("Selecione primeiro o seu usuário para solicitar o reset.");
          return;
        }

        const usuarioConfig = obterUsuarioPorId(usuarioId);
        if (!usuarioConfig) {
          mostrarErro("Usuário inválido.");
          return;
        }

        const btnReset = document.getElementById("btn-solicitar-reset");
        btnReset.disabled = true;
        btnReset.textContent = "Enviando solicitação...";

        try {
          if (typeof solicitarResetSenhaPlanilha !== "function") {
            throw new Error("Função de reset indisponível.");
          }
          const res = await solicitarResetSenhaPlanilha(usuarioConfig);
          if (!res.sucesso) {
            throw new Error(res.erro || "Falha ao registrar solicitação.");
          }
          mostrarSucesso(
            res.mensagem ||
              "Solicitação de reset enviada ao administrador."
          );
        } catch (err) {
          mostrarErro(err.message || "Erro ao solicitar reset de senha.");
        } finally {
          btnReset.disabled = false;
          btnReset.textContent = "Esqueci minha senha / Solicitar reset ao Admin";
        }
      }

      async function aoEnviarLogin(event) {
        event.preventDefault();
        limparMensagens();

        const usuarioId = selectUsuario.value;
        if (!usuarioId) {
          mostrarErro("Selecione um usuário da lista.");
          return;
        }

        const usuarioConfig = obterUsuarioPorId(usuarioId);
        if (!usuarioConfig) {
          mostrarErro("Usuário inválido.");
          return;
        }

        const lembrar = document.getElementById("check-lembrar").checked;
        const btn = document.getElementById("btn-submit-login");
        btn.disabled = true;

        try {
          if (modoCadastroPrimeiroAcesso) {
            const novaSenha = document.getElementById("input-nova-senha").value;
            const confirmar =
              document.getElementById("input-confirmar-senha").value;

            if (novaSenha.length < 6) {
              mostrarErro("A senha deve ter pelo menos 6 caracteres.");
              btn.disabled = false;
              return;
            }
            if (novaSenha !== confirmar) {
              mostrarErro("As senhas digitadas não conferem.");
              btn.disabled = false;
              return;
            }

            btn.textContent = "Salvando senha...";
            const cad = await cadastrarSenhaUsuarioPlanilha(
              usuarioConfig,
              novaSenha
            );
            if (!cad.sucesso) {
              throw new Error(cad.erro || "Não foi possível cadastrar a senha.");
            }

            salvarSessaoAtual(usuarioConfig, lembrar);
            window.location.replace("home.html");
            return;
          }

          const senha = document.getElementById("input-senha").value;
          if (!senha) {
            mostrarErro("Digite sua senha.");
            btn.disabled = false;
            return;
          }

          btn.textContent = "Autenticando...";
          const auth = await autenticarUsuarioPlanilha(usuarioConfig, senha);

          if (auth.naoCadastrado) {
            definirModoCadastro(true);
            btn.disabled = false;
            return;
          }

          if (!auth.sucesso || !auth.autenticado) {
            mostrarErro(auth.erro || "Senha incorreta.");
            btn.disabled = false;
            btn.textContent = "Entrar";
            return;
          }

          const usuarioAutenticado = {
            ...usuarioConfig,
            nome: auth.usuario?.nome || usuarioConfig.nome,
            cargo: auth.usuario?.cargo || usuarioConfig.cargo,
            lojas: auth.usuario?.lojas
              ? String(auth.usuario.lojas)
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : usuarioConfig.lojas,
          };

          salvarSessaoAtual(usuarioAutenticado, lembrar);
          window.location.replace("home.html");
        } catch (err) {
          mostrarErro(err.message || "Erro de comunicação com o servidor.");
          btn.disabled = false;
          btn.textContent = modoCadastroPrimeiroAcesso
            ? "Cadastrar Senha e Entrar"
            : "Entrar";
        }
      }
    