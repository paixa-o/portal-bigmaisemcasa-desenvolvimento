# Integração com a API

Este inventário é derivado do front-end v4.3.0, não do código do Apps Script. Não documenta garantias de autorização ou contratos completos do servidor.

`URL_API_PLANILHA` está em `global/js/config.js`. `portalApiGet(consulta)` recebe uma query já montada e acrescenta `t` para evitar cache; `portalApiPost(dados)` envia JSON com `Content-Type: text/plain;charset=utf-8`. Ambas verificam HTTP e interpretam JSON. Vários módulos ainda usam `fetch` diretamente.

| Área | Ações observadas no código (não exaustivas) | Referência |
|---|---|---|
| Autenticação | `listarUsuarios`, `consultarUsuario`, `cadastrarSenha`, `autenticarUsuario`, `solicitarResetSenha`, `salvarUsuarioAdmin` | `global/js/auth.js` |
| Perfis | `listarPerfis`, `salvarPerfil`, `excluirPerfil` | `global/js/permissoes.js` |
| Administração | `salvarLoja`, `excluirLoja`, `listarSolicitacoesReset`, `resetarSenhaUsuario` | `admin/admin.js` |
| Entregas | `listarDadosEntregas`, `salvarEntregador`, `salvarLancamentoEntrega`, `excluirLancamentoEntrega` | `entregas/js/` |
| Motorista | `listarMotoristasAtivosPublico`, `consultarEntregasMotorista` | `entregas/motorista/motorista.js` |
| Solicitações | `buscarProduto`, `criar`, `editar`, `atualizarStatus`, `marcarWhatsApp`; listagem via GET sem `acao` | `solicitacoes/` |

As consultas por CEP usam também ViaCEP em alguns formulários. Não reproduza requisições reais para testar a estrutura. Para testes de integração, criar uma cópia das planilhas e um Apps Script independente, com dados fictícios, e configurar sua URL somente no desenvolvimento. Antes de padronizar outras chamadas, comparar método, parâmetros, resposta e tratamento de erro. Não repetir automaticamente POSTs sem proteção contra duplicidades no servidor.
