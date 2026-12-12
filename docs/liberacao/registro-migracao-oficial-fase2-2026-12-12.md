# Migração oficial v7 — fase 2 executada

## Registros Supabase

| Migração | Versão | Resultado |
|---|---|---|
| v7_fase2a_complementos_aditivos | 20261212131651 | Sucesso |
| v7_fase2b_funcoes_privadas | 20261212131826 | Sucesso |
| v7_fase2c_reconciliacao_cadastros_gatilhos | 20261212132148 | Sucesso |
| v7_fase2d_grants_admin | 20261212132403 | Sucesso |

A fase 2A adicionou quatro colunas, 20 chaves estrangeiras e um índice. A fase 2B criou 110 funções sem grants, com 16 adaptações, e a view com security_invoker=true. A fase 2C reconciliou 22 funções preexistentes, preservou cinco funções legadas, atualizou três constraints, instalou 17 gatilhos e inseriu 26 permissões no catálogo. O catálogo de cargos foi gerado a partir dos registros oficiais: oito cargos, oito registros-base de histórico e 36 vínculos cargo-funcionário. Não houve cópia de dados operacionais do DEV.

A fase 2D aplicou 63 grants de execução explicitamente listados (52 authenticated, 11 service_role, zero anon para as 110 novas funções) e USAGE restrito do esquema de consulta. A expansão de 31 para 57 ações atingiu apenas o administrador principal; uma comparação transacional verificou a preservação dos demais atributos de acesso e dos demais usuários. As duas funções legadas de homologação de produção continuam sem grants novos.

Conferência posterior: 230 funções, 40 gatilhos nos esquemas examinados, 57 tabelas com RLS, 207 solicitações, 2.590 entregas, 36 funcionários, 5 acessos e 57 permissões do catálogo. O modo operacional de produção continua false.

A dispensa do backup integral e do ensaio isolado não representa homologação funcional. Falta implantar os handlers Edge operacionais, conferir a configuração de ativação, publicar o frontend pelo repositório pessoal e homologar o portal. Não se deve repetir nenhuma migração já registrada.
