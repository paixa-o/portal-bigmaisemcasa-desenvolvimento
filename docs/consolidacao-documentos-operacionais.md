# Consolidação de dados dos documentos operacionais

Duas funções foram extraídas do controlador para solicitacoes/comprovantes.js: montagem dos dados do canhoto e campos de detalhes de solicitações. Preservadas condições de liberação, modalidades, validação e normalização dos produtos, limite de 20 produtos, textos, ordem dos campos, dados fiscais, vínculos de estorno e duas vias. A renderização de canhotos e comprovantes de estorno, paginação, impressão, permissões e chamadas remotas continuam no fluxo anterior. Nenhum ajuste de layout ou banco. Não constitui revisão de segurança do modo de ensaio.

Quatro testes de equivalência com referências congeladas e dados fictícios cobrem 432 combinações de liberação/modalidade, 216 de produtos, casos de dados obrigatórios e 24 combinações de detalhes. A homologação visual de impressão e documentos financeiros permanece necessária. Cache atualizado.
