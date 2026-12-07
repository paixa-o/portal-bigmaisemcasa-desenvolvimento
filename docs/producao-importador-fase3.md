# Produção — fase 3: persistência transacional interna

## Referência verificada
Ativo v6.0.10: 8d7208536be86b2fa7d935dae517d2cf75227a46.
Desenvolvimento publicado v6.0.10: 69518ba7f1bdca196480dc02225e69a25b4d9651.
A implementação permanece na branch do módulo Produção, sem publicação de interface. Migração `producao_importar_pedidos_lote_v1` aplicada somente ao Supabase experimental.

## Contrato
`bigmais_exp.importar_pedidos_lote_v1(hash_completo, hash_rotas, revisao, ator, lote)` recebe os pedidos normalizados. SECURITY INVOKER; proprietário postgres; EXECUTE revogado de PUBLIC, anon, authenticated e service_role. A função não é um endpoint utilizável pelo navegador. O futuro servidor deve validar a identidade do operador, suas lojas autorizadas e permissão de importar, recalcular SHA-256 dos bytes originais e conferir a prévia antes de chamar uma interface restrita. Não expor credenciais postgres.

- Reutiliza tabelas e índices já criados, sem alterar o esquema das tabelas operacionais antigas.
- Serializa lotes e verifica revisão da última importação concluída.
- Par de hashes já concluído retorna o mesmo resultado somente se a impressão digital do JSON normalizado coincidir. Um novo par com conteúdo inalterado não gera novo evento de alteração do pedido.
- Pedido identificado por loja + número. Linha identificada por SKU quando único no pedido. Ajustes mantêm ID; novos itens acrescentados; ausência de item ou SKU repetido bloqueia o lote. Corte explícito é dado de origem, não exclusão.
- Busca catálogo por SKU exato; produto ausente é contado e permanece sem vínculo; ambiguidade bloqueia.
- Histórico de criação/alteração inclui status anterior/atual, campos alterados, chaves e quantidades de itens alterados. Não inclui snapshots completos com dados pessoais.
- Bloqueia mudanças de data original, alterações em pedidos arquivados e regressões de status terminal.
- Lote inteiro é atômico; erro reverte pedidos, detalhes, itens, histórico e registro de importação. Sequências podem avançar mesmo em rollback, sem importância comercial.
- Limites iniciais: 2.000 pedidos, 50.000 itens, 1.000 linhas por pedido, 30 MB do JSON serializado; ainda não houve ensaio de performance/limites com lote real.

## Testes
Script `supabase/producao/testar-importar-pedidos-lote-v1.sql` executado no Supabase experimental com pedido fictício: criação, reenvio, conflito de hashes, lote inalterado, alteração de quantidade e inclusão de item não catalogado, revisão desatualizada, ausência de item, SKU duplicado, regressão terminal e atomicidade de lote misto. Todos aprovados; subtransação revertida deliberadamente. Verificação posterior: seis tabelas de Produção vazias; ACL apenas postgres; função ausente no ativo.

## Limites ainda abertos
Hash dos arquivos originais deve ser calculado/verificado pelo futuro servidor: o SQL recebe os hashes, mas não tem os bytes dos CSV. Revisão concorrente não prova que um CSV recém-enviado é cronologicamente mais recente do que outro. Definir confirmação da origem/atualidade antes da publicação. Normalizador inicial ainda não inclui observações e motivos de ajuste/corte no retorno; completar a projeção conforme necessidade operacional e minimizar dados pessoais. Não inventar identificadores para distinguir duas linhas de SKU repetido; preparar fluxo de revisão. Não importar dados reais até aprovar autenticação, escopo de loja, validação de prévia, performance e política de reimportação.

Próximo: camada de autorização e prévia/confirmar importação no ambiente experimental. Preservar padrão visual do portal, menus e fluxos existentes.
