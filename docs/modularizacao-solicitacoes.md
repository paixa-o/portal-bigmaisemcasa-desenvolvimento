# Regras operacionais de solicitações e financeiro

Primeira extração do domínio de solicitações para `solicitacoes/regras-operacionais.js`: sete regras de disponibilidade de operações, seleção de lojas de criação, validação de dados fiscais e montagem/validação dos dados de estorno. Mantidas as condições anteriores de tipo, situação, vinculação, comprovante, permissão por loja e valores monetários. Os adaptadores mantêm as chamadas existentes; a autorização efetiva no servidor e os contratos RPC não foram modificados.

Quatro testes comparam o novo módulo às funções do commit anterior, incluindo estados nulos, escopos de lojas, permissões parciais, valores acima do pedido e dados fiscais herdados. Nenhuma alteração visual, de banco ou produção. Homologação de fluxos reais e das demais operações continua necessária. O módulo integra a publicação e a chave de cache do controlador foi atualizada.
