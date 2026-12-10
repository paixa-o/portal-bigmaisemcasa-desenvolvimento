# Preparação de produção — continuação

Em 10/12/2026, 10 funções adicionais foram transformadas em memória usando as definições exatas do catálogo DEV, consultadas em transação READ ONLY. Nenhuma alteração no banco. O gerador combinado abrange 13 funções, incluídas as três da etapa anterior. Não é um delta completo. Nenhum corpo de função consultado foi copiado para o repositório público.

| Função | Linhas originais | Após transformação |
| --- | ---: | ---: |
| producao_designar_rascunho_v1 | 37 | 36 |
| producao_designar_rascunho_v2 | 39 | 38 |
| producao_itens_internos_v2 | 38 | 37 |
| bigmais_exp_producao_coletor_v1 | 192 | 187 |
| bigmais_exp_producao_consulta_v2 | 72 | 71 |
| bigmais_exp_producao_departamentos_v1 | 126 | 125 |
| bigmais_exp_producao_painel_v1 | 52 | 51 |
| bigmais_exp_producao_painel_v2 | 53 | 52 |
| producao_exigir_designacao_v2 | 28 | 19 |
| bigmais_exp_producao_lotes_homologacao_v1 | 12 | 11 |

As oito funções com o predicado de lote em comum passam a exigir simultaneamente o sinal de operação real e o predicado de origem oficial por loja. Os dois caminhos restantes (validação de designação e histórico legado) recusam a operação se o modo não estiver habilitado. O coletor deixa de consultar catálogo fictício ou mapa fixo de etiquetas, preservando DV, reconhecimento de EAN/PLU, prioridade de código exato e ambiguidade. O predicado de designação, autorização por loja, revisões e controles de autoria continuam nos corpos originais. Os filtros de exclusão de identificadores reservados permanecem onde necessários, não são usados como autorização positiva.

O gerador exige os hashes exatos de catálogo e a presença das 13 funções originais no clone. Revoga grants padrão e repõe somente service_role nas entradas que já possuem esse grant. Termina em ROLLBACK e não habilita o modo real. Não executar em nenhum projeto ativo.

**Ressalva de segurança:** a leitura das definições de consulta v2 identificou agregações de colaboradores e habilitações sem um filtro externo explícito pelo escopo do operador. O controle de pedidos/designações não demonstra privacidade desses cadastros. Revisar o conteúdo da visão de identidades, filtros por loja e teste negativo com operador de uma única loja antes da liberação. Não conceder acesso adicional. A compatibilidade do endpoint legado de departamentos com o escopo de loja também precisa de teste específico. As outras 13 funções prefixadas, auxiliares sem esse prefixo, visão, dependências de identidade, constraints, Edge e delta de outros módulos permanecem em revisão. Não tratar 13/26 como percentual de liberação.

## Ensaio em banco descartável

O workflow associado usa PostgreSQL local descartável em runner GitHub, sem credenciais dos projetos, para testar o predicado de origem com registros sintéticos. Isso não substitui a restauração de um clone Supabase real: não testa Auth, Storage, importação completa ou as 13 funções integradas. O gerador não faz conexões.
