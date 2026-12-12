# Migração oficial v7 — fase 1 executada

- Migração Supabase: 20261212131403 / v7_fase1_estrutura_privada.
- SQL versionado: migracao-oficial-v7-fase1-estrutura-2026-12-12.sql (blob ac06dc9b52fa1abb2bec503132412f02a502b8c3, commit 8a142bd3882d25d2a049fc1e1bd78abd9b4306d2).
- Resultado da API: success=true. Conferência posterior: 57 tabelas nos dois esquemas, 29 novas tabelas vazias, todas com RLS e nenhuma com privilégios diretos anon/authenticated/service_role. 130 restrições criadas; 21 índices explícitos e 10 sequências preparadas.
- Permanecem 2.590 lançamentos de entregas, 31 permissões no catálogo e 120 funções no escopo conferido. Nenhuma tabela existente alterada pela fase 1. Nenhum usuário, pedido, cargo ou vínculo de teste copiado.
- Serviços novos ainda em manutenção; portal oficial não publicado nesta fase.

## Continuação obrigatória

A base oficial agora contém as 29 tabelas novas. Não executar novamente o compositor de ensaio anterior, que pressupõe 28 tabelas e ausência do esquema privado. A próxima migração deve conferir os objetos implantados e aproveitar a fase 1, sem recriá-los.

Restam quatro colunas em tabelas preexistentes, 20 restrições aditivas (incluindo relacionamentos com tabelas preexistentes), um índice explícito, três restrições compartilhadas a reconciliar, 17 gatilhos, uma view, funções novas e reconciliadas, configuração funcional necessária e grants. Preservar a função de homologação legada desabilitada. Não copiar registros operacionais do DEV. Preparar ativação dos serviços e publicação via repositório pessoal após a fase complementar.

A dispensa do backup integral e do ensaio isolado está registrada. A verificação desta fase foi feita diretamente após execução, não representa homologação do portal inteiro.
