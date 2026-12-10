# Consolidação técnica — 10/12/2026

Base publicada DEV: 30a0a746b0d683a4ff72e35652cc08e3051ce8ca. Formatação aprovada (344 testes): 880a16594c3d111e84ea53980431aac8bd11d630. Desempenho aprovado (345 testes): a6023b754164b1a296bd692a641ec1403e7e28a7.

A consolidação utiliza as fontes normalizadas não conflitantes, mantém a lógica de desempenho e normaliza novamente os três arquivos compartilhados. O teste de formato incorpora as verificações de ambos os candidatos e um teste adicional de invalidação de prévia de solicitações ao mudar loja/sessão. Nenhum SQL, servidor ou site oficial foi alterado.

A aprovação isolada não substitui a regressão combinada. Não publicar no ambiente oficial antes de 13/12/2026 e da autorização explícita. A homologação visual, o teste real de desempenho, o backup restaurável, os contratos atualizados e o delta SQL permanecem portões separados.

Repositório público: não incluir credenciais, dados pessoais, payloads ou configurações privadas nos relatórios. Preservar a política de sessão e o cache offline do coletor. Não incluir workflows temporários de auditoria no pacote oficial.

## Resultado da integração

Execução 48648355387 aprovada: 346/346 testes, zero falhas e zero ignorados. Debug-check e sintaxe dos três arquivos compartilhados aprovados, inventário e contratos de publicação aprovados. Commit integrado a4feca8b6e21cabfbcd20ef3dbb10b0404fd47bb. A promoção ao DEV exclui workflows temporários; não altera a origem de publicação nem a lista de arquivos públicos. O arquivo de permissões rejeitado pelo formatador permanece intacto. Homologação no navegador continua obrigatória.

## Complemento de catálogo RPC

Consulta de metadados em transação somente leitura no DEV: todas as 17 referências novas localizadas, todas retornam jsonb e são SECURITY INVOKER na entrada pública. 16 com EXECUTE para authenticated, sem anon e service_role; consulta de cliente exclusivamente service_role entre os três papéis examinados. A existência e concessão de execução não demonstram autorização interna, semântica, nem cobertura integral do catálogo. Nenhuma função invocada. Consultar [complemento dos contratos](../contratos-rpc-complemento-2026-12-10.md).

## Desempenho medido no servidor

Consulta agregada de pg_stat_statements DEV, desde reset em 04/12/2026 18:45 UTC até 10/12/2026. Sem exportar texto SQL, payload, credenciais ou dados pessoais. Agrupamento aproximado pelo primeiro nome RPC reconhecido; inclui testes e tráfego histórico, não mede rede/navegador nem percentis e não demonstra desempenho oficial.

| Operação identificada | Chamadas | Média execução SQL | Total acumulado |
| --- | ---: | ---: | ---: |
| Histórico de solicitações dev6 | 617 | 158,12 ms | 97,56 s |
| Diagnóstico auth | 171 | 315,40 ms | 53,93 s |
| Coletor v1 | 1055 | 29,19 ms | 30,79 s |
| Departamentos v1 | 170 | 95,17 ms | 16,18 s |
| Agenda operacional | 223 | 34,04 ms | 7,59 s |
| Contexto de acesso | 377 | 14,76 ms | 5,56 s |

Variantes históricas dev4, dev5 e historico59 apresentam médias de 1,58–1,93 s com 10–15 chamadas; verificar consumidores ativos antes de otimizar ou remover. Priorizar análise do histórico dev6 e do diagnóstico de autenticação sem desabilitar autorização. Advisors: um apontamento de chave estrangeira sem índice, um de índice sem uso observado; nenhum índice alterado. Confirmar plano e carga representativa antes de recomendar DDL. Estatísticas não são benchmark antes/depois do candidato.
