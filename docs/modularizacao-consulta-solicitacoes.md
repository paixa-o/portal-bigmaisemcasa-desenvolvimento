# Consulta e paginação de solicitações

Extração de dez funções para `solicitacoes/consulta.js`: leitura, normalização e aplicação de filtros, parâmetros por cursor, identificação de pesquisa pendente, bloqueios de paginação, validação de histórico e elegibilidade, valores de células e indicadores. Preservados o contrato RPC, limite de dez registros, pesquisa manual, ordem dos filtros e textos de interface. O transporte, controle de sessão, mutação do estado da consulta e ações das linhas permanecem no controlador.

Cinco testes de equivalência comparam a extração com trechos do controlador anterior, incluindo filtros vazios, cursores, respostas inválidas, formatos de valores e indicadores. Não há alteração intencional de regra de negócio, interface visual, banco ou produção. A publicação e a homologação em navegador devem ser verificadas. O novo módulo integra a lista de publicação e o controlador tem nova chave de cache.
