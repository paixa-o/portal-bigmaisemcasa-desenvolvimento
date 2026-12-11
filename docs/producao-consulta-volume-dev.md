## 11/12/2026 — consulta de produção com lote real

Lote 24 concluído: 914 pedidos / 20.749 itens. A consulta integral por departamento atingiu o timeout da API. ANALYZE nas tabelas de produção realizado. Timeout de 55s exclusivamente nas RPCs de departamentos v1 e consulta v2; Edge 65s para leitura, navegador 90s para leitura. Demais chamadas Edge e navegador inalteradas. Permissões verificadas (somente service_role). Nenhum pedido removido, nenhum filtro modificado. A paginação no servidor é melhoria estrutural pendente. Teste EXPLAIN ANALYZE em leitura integral levou aproximadamente 27s, sem gravar dados; validação pelo navegador ainda necessária.

## Janela operacional de três dias — 11/12/2026

Migração DEV `producao_dev_consulta_janela_tres_dias` aplicada nas RPCs `bigmais_exp_producao_departamentos_v1` e `bigmais_exp_producao_consulta_v2`. O filtro é inserido na seleção dos itens antes da agregação, apenas no piloto real, mantendo o modo fictício e as verificações de autorização existentes:

```sql
AND (NOT bigmais_exp.producao_piloto_real_ativo()
     OR p.data_prevista BETWEEN (now() AT TIME ZONE 'America/Sao_Paulo')::date - 1
                            AND (now() AT TIME ZONE 'America/Sao_Paulo')::date + 1)
```

A consulta compartilhada de itens de produção é limitada à previsão de ontem, hoje e amanhã, sem apagar histórico, alterar a importação, o painel geral de pedidos, ou o coletor. A lista auxiliar de designações mantém suas regras anteriores. A data inicial/final escolhida na interface continua filtrando localmente dentro dos três dias. Verificação da consulta real, sem gravar dados: 2.950 itens, 129 pedidos, 10 a 12/12/2026, nenhum item fora da janela. ACL preservada: RPCs acessíveis somente a service_role. A interface não requer nova publicação para a mudança do banco; teste autenticado no navegador pendente.
