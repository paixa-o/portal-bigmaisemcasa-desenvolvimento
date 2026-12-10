# Preparação oficial — 13/12/2026

Referência DEV: 4a2396a8a39d4d9133620c91cc11a477fc8fcdee, publicação 267 concluída, 346 testes aprovados. Referência oficial main: 8d7208536be86b2fa7d935dae517d2cf75227a46. Nenhuma alteração no site ou banco oficial. Inventário consultado em 10/12 em transações somente leitura. Nenhum dado pessoal, segredo ou conteúdo de linhas operacionais exportado.

## Delta de catálogo atualizado

| Objeto | Oficial | DEV | Novo | Divergente |
| --- | ---: | ---: | ---: | ---: |
| Tabelas | 28 | 47 | 19 | 0 |
| Visões | 0 | 1 | 1 | 0 |
| Sequências | 0 | 8 | 8 | 0 |
| Colunas (inclui visão) | 199 | 421 | 222 | 0 |
| Funções | 120 | 212 | 92 | 18 |
| Constraints | 95 | 210 | 115 | 3 |
| Índices | 57 | 103 | 46 | 0 |
| Triggers | 23 | 31 | 8 | 0 |
| Policies | 1 | 1 | 0 | 0 |
| Edge Functions | 5 | 8 | 3 | — |

O catálogo de funções considera bigmais_exp e public.bigmais_exp_*; não é dump integral. As colunas comuns têm igualdade no recorte de tipo, nulabilidade, defaults e identidade; não prova igualdade de dados. Nenhum objeto exclusivo oficial encontrado nos recortes. A visão nova não tem grants diretos de SELECT/INSERT/UPDATE/DELETE a anon/authenticated. As 47 tabelas DEV têm RLS; SELECT direto authenticated em solicitacoes; nenhuma escrita direta aos papéis anon/authenticated. Verificar autorização interna e exposição da visão.

## Rascunho aditivo atualizado

[Ensaio estrutural](ensaio-estrutura-aditiva-2026-12-10.sql): 19 tabelas, 210 colunas em novas tabelas, 4 colunas em tabelas existentes, 115 novas constraints, 18 índices explícitos (os demais são criados pelas constraints) e 8 sequências de identidade. Criado a partir de metadados atuais, sem dados. Não executado, não é migração final. Tem trava de confirmação de ambiente isolado e ROLLBACK. A trava não comprova isolamento: responsável verifica conexão. Não aplicar sobre produção ou DEV. Defaults e dependências de funções precisam de ensaio. Não inclui visão, funções, triggers, grants definitivos nem as três constraints compartilhadas divergentes. O SQL histórico de 08/12 permanece intacto.

Quatro colunas adicionais em estruturas existentes: acessos_auth_exp.tipo_acesso (gerada); catalogo_permissoes_exp.dependencias e sensivel; entregadores.cargo_id (nula). Não atribuir cargos ou permissões automaticamente a partir da massa DEV.

## Ordem de implantação a ensaiar

1. Backup oficial recuperável (banco, Auth, Storage e fontes Edge); registrar referência e testar restauração em clone autorizado, nunca sobre os projetos em uso.
2. Preparar estrutura aditiva em clone, criar tabelas e colunas antes das FKs. Cargos antes do vínculo com entregadores; colaboradores_vinculos antes de jornadas/registros; registros antes de históricos e alterações da agenda. Importações/arquivos antes dos pedidos, pedidos antes dos itens/detalhes/históricos, itens/designações antes das designações de itens. Auth, lojas, produtos e entregadores são dependências já existentes.
3. Reconciliar constraints comuns: ampliar catálogo de ações nas duas constraints de acesso/modelo com validação dos dados existentes; revisar diferença textual da competência. Preparar catálogo de permissões e cargos iniciais sem importar pessoas, senhas, vínculos, pedidos ou permissões de teste.
4. Instalar funções em ordem de dependências, revisar 18 substituições e 92 novas, incluindo funções privilegiadas; visão, triggers, grants específicos e testes negativos. Não usar CREATE OR REPLACE em lote sem verificar assinaturas/contratos. Não promover guardas DEV, massa fictícia ou autorizações de piloto.
5. Validar serviços e configuração oficial com credenciais somente no gerenciador de segredos. Preparar frontend oficial separado; preservar URL histórica, hotfixes, contratos e filas.
6. Executar aceite funcional, segurança por perfil/loja, visual, coletor físico e regressão. Publicar somente com autorização no domingo e todos os portões aprovados.

## Serviços implantados (metadados)

| Edge | Oficial versão | DEV versão | verify_jwt |
| --- | ---: | ---: | --- |
| bigmais-autenticacao | 5 | 4 | false |
| bigmais-recuperacao | 4 | 4 | false |
| bigmais-primeiro-acesso | 3 | 7 | false |
| bigmais-drive-validar | 5 | 3 | false |
| bigmais-portal | 4 | 1 | true |
| bigmais-producao-dev | — | 17 | true |
| bigmais-consulta-cliente-dev | — | 2 | false |
| bigmais-portal-dev (legado) | — | 5 | false |

Não substituir Edge oficial simplesmente por DEV: versões numéricas não provam equivalência; oficial tem revisões próprias. Reconciliar fonte efetiva, ambiente, contratos e segurança. verify_jwt=false exige autenticação/limitação própria conforme a finalidade; não é, por si só, vulnerabilidade.

## Reversão e bloqueios

- Não há branch isolada disponível nos dois projetos; não criar infraestrutura paga sem autorização. Backup restaurável ainda não demonstrado. Não iniciar migração oficial com esse bloqueio.
- Antes de publicar, registrar commit oficial anterior, fontes e versões das Edge, inventário de catálogo, backup, testes e responsável. Planejar retorno de frontend e Edge por versão verificada.
- SQL aditivo deve manter compatibilidade com cliente anterior até o aceite. Se houver falha, bloquear uso de recursos novos e decidir retorno do site/serviços; não apagar tabelas nem restaurar sobre dados novos sem reconciliação. Falha de autorização, integridade, perda de dados ou login geral é critério de interrupção.
- Sem ensaio, sem delta final executável de funções e serviços, sem homologação real e sem autorização expressa, status da publicação: BLOQUEADA.

A preparação é independente da data reservada; domingo não é autorização para executar uma migração incompleta.
