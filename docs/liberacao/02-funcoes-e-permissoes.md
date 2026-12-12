# Revisão de funções e catálogo de permissões — 12/12/2026

Inventário de leitura: 134 funções a revisar (107 novas, 27 modificadas), 81 SECURITY DEFINER, 15 com EXECUTE efetivo restrito a service_role entre os três papéis consultados. 26 contêm termos de piloto/homologação/teste/experimental na definição (triagem lexical, não prova de exclusividade de teste); nenhuma referência literal aos dois IDs dos projetos foi detectada por esse teste. Uma RPC do delta executável por anon: public.bigmais_exp_minhas_entregas_dev812; preservar contrato público somente após revisão de autorização e limites. Arquivo `02-funcoes-matriz.json` lista assinaturas, hashes e privilégios efetivos, sem corpos SQL, credenciais ou dados pessoais. Classificação por nome é preliminar; todas as decisões de promoção estão pendentes.

- Administração e acesso: 26
- Colaboradores, cargos e agenda: 41
- Entregas e fechamento: 18
- Produção e coletor: 32
- Auxiliares / revisão manual: 14
- Solicitações e consulta: 3

## Catálogo

31 ações oficiais, 57 DEV, 26 novos códigos; nenhuma ação oficial ausente no DEV. Validação somente leitura: 5 acessos e 6 modelos oficiais, nenhum array nulo, excedente de 31 ou contendo código fora do catálogo de 57. Isso não comprova que a nova lógica de autorização preserve o alcance dos perfis. Administradores e operacionais precisam de ensaios de escopo e negação.

O arquivo `02-catalogo-acessos-rascunho.sql.txt` prepara quatro colunas em tabelas comuns e inclusão dos 26 códigos novos no catálogo, sem atualizar arrays de concessão, sem seeds de contas e sem copiar cargos ou funcionários. A coluna tipo_acesso é gerada automaticamente. Metadados dos códigos existentes não são sobrescritos no rascunho; reconciliar diferenças de descrição, estado, escopo, dependências e sensibilidade na revisão. Antes do ensaio, confirmar FK e índice de cargo_id, função acoes_perfil_base_exp, grants, regras de autorização e ordem de constraints. As duas constraints de arrays passam de 31 a 57; a de mês de competências tem texto normalizado equivalente nos catálogos consultados, portanto não substituir sem necessidade. Constraint especial colaborador_finalidade_v1 é um trigger de constraint DEFERRABLE INITIALLY DEFERRED, não um CHECK; incorporar junto aos triggers.

## Critério de preparação

Não promover funções de piloto ou auxiliares fictícias sem revisar chamadores e dependências. Funções comuns exigem preservação das correções oficiais. Rascunho com trava e ROLLBACK, não executado; matriz não representa aprovação individual. Nenhum dado real copiado nem banco alterado. Permanecem pendentes delta executável integrado, ensaio isolado, backup recuperável, autorização final, serviços e pacote oficial.
