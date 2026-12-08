# DEV23 — correção de sobreposição de conteúdo em rodapés

Varredura de folhas CSS do portal, produção, horas, coletor, motorista e estilos auxiliares. O defeito ocorre quando o rodapé sticky deixa um intervalo entre a sua borda e o limite de rolagem do diálogo, devido ao padding do diálogo e offsets inferiores divergentes (-24px, -16px, -1px, 0). A pintura anterior não cobria o intervalo.

A folha final `global/css/rodapes-modais-dev23.css` limita a fixação aos grupos finais de ações, com fundo opaco e padding inferior pertencente ao rodapé. Preserva ações intermediárias, modais inline e impressão. Cabeçalhos e paginação de sugestões permanecem opacos. As páginas independentes de horas, motorista e produção não apresentam regras sticky de rodapé nos estilos inspecionados; coletor já tem painel de leitura sticky com fundo do painel.

Modais marcados (26): rh-email, cadDialog, modeloEditor, conta46Dialog, modeloAplicar, scopeDialog, acDialog, entEditor, entExcluirDialog, entCompDialog, confirmacao, fiscal, nova, ed_nova, conversao, estorno, pdfDialog, func48Editor, ativar51, solicitar819Dialog, recuperar819Dialog, codigo51, doc53, comDev4, escolherEstDev6, sessaoAviso606.

Sem alteração de regras de negócio ou banco de dados. Homologar visualmente a aplicação real em navegador e celular.
