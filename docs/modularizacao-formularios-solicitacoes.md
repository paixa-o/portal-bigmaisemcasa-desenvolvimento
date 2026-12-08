# Formulários de devolução e troca

Extração da leitura e validação de abertura e edição, montagem dos dados de edição e validação da resposta antes do preenchimento da tela para `solicitacoes/formularios.js`. Preservados a ordem de validação, os textos de erro, os limites de itens, os formatos de quantidade, o escopo por loja, as regras de compra inteira e entrega em loja e os contratos de protocolo e revisão. Os catálogos, CEP e cliente continuam com as funções originais, passadas como dependências.

Três testes comparam os resultados, erros e ordem das chamadas com o controlador anterior, usando dados fictícios. O preenchimento visual e a gravação no banco não foram alterados. A homologação em navegador permanece necessária. O módulo integra a lista de publicação e a chave de cache do controlador foi atualizada.
