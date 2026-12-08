# Filtros administrativos

Extração de cinco funções de seleção e apresentação de funcionários, contas e perfis para `global/js/administracao/filtros.js`. Os adaptadores no controlador preservam nomes existentes, ordem de registros, pesquisa sem acentos, filtros de situação, função e loja, rótulos de perfil e exclusão de contas individuais legadas da listagem operacional. Os dados são recebidos por parâmetro, sem estado próprio, DOM ou rede.

A suíte `tests/filtros-administrativos.test.mjs` compara com as cinco funções do commit anterior, incluindo 700 comparações previstas em quatro testes. A publicação inclui o novo arquivo e atualização da chave de cache do controlador. Não altera autorização, banco, interface ou produção. Homologação visual e validação da publicação pelo CI ainda necessárias.
