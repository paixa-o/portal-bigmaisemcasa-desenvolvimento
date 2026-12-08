# Conferência de contratos RPC — DEV

Referência 5d0d4a7b2040b787435a4cbc59c2e2f188f9dceb. Consulta somente leitura ao catálogo de funções public.bigmais_exp_*. 102 entradas de catálogo, 61 referências arquivo/função, 59 nomes distintos; 0 referências sem função ou grant esperado.

| Arquivo | Referências | Sem função/grant |
| --- | ---: | ---: |
| global/js/portal-supabase.js | 52 | 0 |
| global/js/servico-supabase.js | 1 | 0 |
| entregas/motorista/motorista.js | 2 | 0 |
| supabase/functions/bigmais-producao-dev/handler.mjs | 6 | 0 |

Papéis esperados: controlador e serviço autenticado; página individual anon; Edge de produção service_role, exceto contexto autenticado. A existência de função e grant é uma condição necessária, não suficiente. Nenhum RPC foi invocado. Evidência individual em [contratos-rpc-dev.json](contratos-rpc-dev.json). Revisar autorização efetiva, escopo, parâmetros e retorno em homologação; não conceder grants automaticamente para corrigir divergências.
