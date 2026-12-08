# DEV24 — rodapé separado da área de rolagem

A revisão DEV23 não resolveu a sobreposição no portal real (relato do usuário: editor funcional e detalhes de solicitação). Substituição estrutural: 26 diálogos com uma área de conteúdo rolável e rodapé estático como irmão dessa área. Os formulários originais, IDs, tipos de botão e associações de submissão permanecem. Os wrappers não criam caixas nos formulários inline ou impressão. Em alturas até 340px, toda a janela rola com rodapé no fluxo normal. A troca de abas do editor volta ao topo do novo corpo.

Sem alteração de banco, regras de negócio ou portal oficial. Validar o comportamento no portal real, inclusive submissão de formulários e navegação em abas.
