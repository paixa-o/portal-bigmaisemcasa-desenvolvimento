# Rascunho estrutural de migração oficial — 12/12/2026

Extraído de catálogo PostgreSQL, em leitura. 26 tabelas novas, 252 colunas, 9 sequências de identidade (sem valores correntes), 142 restrições ordinárias, 20 índices independentes. 1 constraints especiais separadas para revisão junto aos triggers: colaboradores_vinculos.colaborador_finalidade_v1 (t). O rascunho não foi executado, contém exceção deliberada e ROLLBACK. Não é delta integral nem deve ser aplicado no oficial.

## Quatro colunas novas em tabelas já existentes (fora do rascunho)

- acessos_auth_exp.tipo_acesso: text, gerada STORED por CASE conforme perfil admin, cardinalidade das ações (operacional) ou individual.
- catalogo_permissoes_exp.dependencias: text[] NOT NULL, default array vazio.
- catalogo_permissoes_exp.sensivel: boolean NOT NULL, default false.
- entregadores.cargo_id: uuid, nullable, sem default.

Necessário revisar classificação, catálogo de ações, cargo e vínculos a partir dos dados oficiais. Não copiar registros DEV ou expandir automaticamente permissões.

## Outros objetos e dependências

Comparativo: 145 constraints e 58 índices novos; 17 triggers novos; 9 sequências; 1 policy comum sem divergência. Três constraints compartilhadas divergentes: acessos_auth_exp_acoes_check, exp54_modelo_acoes_ck, competencias_entregas_mes_check. 107 funções novas e 27 comuns divergentes. Revisar dependências de CHECKs, índices, FKs, triggers, donos, grants, RLS, opções de tabelas, extensões, seeds autorizados e rotinas exclusivas de piloto/teste. As revogações do rascunho são conservadoras, não ACL final. Sem dados, usuários, senhas ou valores atuais de sequências. A extensão .sql.txt identifica artefato interno não executável pela rotina de publicação.

## Backup e ensaio

Nenhum backup recuperável confirmado; sem branch isolada nos projetos na consulta anterior e sem PostgreSQL/Supabase CLI disponível na sessão local. Não criar recursos cobrados sem autorização. Usar backup privado com proteção de Auth, Storage e configurações Edge; testar restauração isolada sem integrações externas. Documentação: https://supabase.com/docs/guides/platform/backups e https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore.

Nenhuma alteração efetuada nos bancos DEV ou oficial.
