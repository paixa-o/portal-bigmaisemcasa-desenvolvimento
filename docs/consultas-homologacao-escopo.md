# Consultas reproduzíveis de escopo DEV

Executar exclusivamente no SQL Editor do projeto de desenvolvimento autorizado, como administrador técnico. Consultas de leitura e rollback, sem copiar resultados pessoais. Não substitui teste pela API.

```sql
BEGIN READ ONLY;
WITH lojas AS (
  SELECT id, 'Loja ' || numero || ' - ' || nome AS rotulo
  FROM bigmais_exp.lojas
), cenarios AS (
  SELECT 'principal' AS caso,
    bigmais_exp.loja_no_escopo_exp('atendimento', a.id, ARRAY[]::text[], b.rotulo) AS observado,
    a.id = b.id AS esperado
  FROM lojas a CROSS JOIN lojas b
  UNION ALL
  SELECT 'adicional',
    bigmais_exp.loja_no_escopo_exp('atendimento', a.id, ARRAY[b.id], c.rotulo),
    c.id IN (a.id, b.id)
  FROM lojas a CROSS JOIN lojas b CROSS JOIN lojas c WHERE a.id <> b.id
  UNION ALL
  SELECT 'sem_escopo',
    bigmais_exp.loja_no_escopo_exp('atendimento', NULL, ARRAY[]::text[], a.rotulo), false
  FROM lojas a
  UNION ALL
  SELECT 'admin_global',
    bigmais_exp.loja_no_escopo_exp('admin', NULL, ARRAY[]::text[], a.rotulo), true
  FROM lojas a
  UNION ALL
  SELECT 'adicionais_nulas',
    bigmais_exp.loja_no_escopo_exp('atendimento', a.id, NULL, b.rotulo), a.id = b.id
  FROM lojas a CROSS JOIN lojas b
)
SELECT caso, count(*) AS testes,
  count(*) FILTER (WHERE observado IS NOT DISTINCT FROM esperado) AS aprovados
FROM cenarios GROUP BY caso ORDER BY caso;
ROLLBACK;
```

A quantidade de cenários varia conforme o número de lojas; exigir igualdade entre testes e aprovados. Não concluir isolamento entre usuários reais a partir deste teste.
