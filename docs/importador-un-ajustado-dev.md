# Regularização de quantidade UN ajustada no CRM (DEV)

Exclusivamente UN: quando QTD_ORIGINAL é fracionária, ITEM_AJUSTADO=S e QTD é inteira, aceitar QTD operacional mantendo QTD_ORIGINAL e valores originais. Sem ajuste confirmado ou com QTD final fracionária, rejeitar. KG e demais regras permanecem inalterados. A prévia local e do servidor exibem a contagem de itens regularizados quando houver ocorrências.

## Publicação coordenada, somente DEV

- Conferir a versão efetivamente implantada da função interna e as restrições da tabela antes de aplicar o SQL candidato. CREATE OR REPLACE conserva assinatura e permissões.
- Executar testes SQL em base de ensaio vazia; não executar sobre o piloto real.
- Atualizar em conjunto importador local, interface e Edge Function bigmais-producao-dev, que reutiliza o normalizador. Não implantar no portal oficial. Validar prévia local, autenticada e gravação autorizada DEV.
- Não alterar CSVs ou hashes, nem incluir dados reais no GitHub.

Validação: 384 cenários preexistentes e seis adicionais do normalizador executados em memória. Testes SQL e integração implantada pendentes.
