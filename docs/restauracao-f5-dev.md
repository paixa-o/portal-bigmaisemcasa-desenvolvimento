# Recuperação de sessão e navegação — DEV

- Colaboradores e Agenda agora são módulos restauráveis, com verificação de autorização após login.
- Coletor independente: sessão por aba (sessionStorage, sem senha), renovação com mesma identidade, prazo de 12h e inatividade de 1h preservados. F5 revalida acesso ao servidor; indisponibilidade temporária permite retomar ao reconectar. IndexedDB e fila offline não alterados. A designação é reaberta apenas se já iniciada e ainda retornada pelo servidor. Não executa abertura automática de tarefas.
- Coletor integrado: restaura designação da mesma sessão, sem alterações de autorização.
- Minhas Entregas independente: sessão de consulta por aba com o prazo original de 590s, período preservado, revalidação remota, saída/expiração limpam armazenamento; retorna à primeira página.
- Pendentes: preservação detalhada de filtros/subabas nos módulos, retomada offline após F5 sem internet (exige reconexão para revalidar), testes reais no navegador. Nenhum SQL ou portal oficial alterado.

## Segunda etapa: filtros de navegação

Salva no registro da sessão por aba, ao recarregar ou ocultar a página, somente valores de navegação autorizados: abas e filtros de Colaboradores; período, categoria, loja e dia da Agenda; seleção rápida, loja, rota, departamento e status de Separação; filtros de loja/tipo/status de Solicitações; datas e loja de Entregas quando disponíveis. Não guarda pesquisas livres, formulários de gravação, dados de pessoas ou resultados. Opções restauradas são conferidas com o catálogo autorizado; o servidor continua responsável pela autorização. A paginação retorna à primeira página. Painel geral de produção, calculadora, fichas internas, seleção de separador e rascunhos não retomam detalhes/estado ainda. F5 offline exige reconexão para revalidar o coletor, preservando a fila local.
