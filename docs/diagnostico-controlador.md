# Diagnóstico do controlador central

A comparação de AST do Prettier rejeitou o controlador. Este diagnóstico isolado e somente leitura usa a mesma versão da ferramenta instalada por npm ci. Não modifica o arquivo original nem publica o site. O resultado identifica caminhos e tipos de nós divergentes, sem imprimir valores do código. A API interna de diagnóstico da ferramenta é dependente da versão fixada. Nenhuma extração de módulos deve ser promovida sem comparação e testes.
