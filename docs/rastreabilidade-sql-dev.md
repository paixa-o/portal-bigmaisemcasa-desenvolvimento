# Rastreabilidade SQL — ambiente experimental

Data: 08/12/2026. Referência: 36e4d8c02b3f547594a68cc95d8ea6e95b5e0a7d.

## Evidências

46 arquivos SQL; 72 migrações registradas; 32 arquivos com igualdade exata de conteúdo registrado; 14 sem igualdade; 40 migrações sem arquivo idêntico encontrado. Comparação somente leitura, pelos hashes Git blob e SHA-256 do histórico. Nenhum conteúdo de migração que possa incluir dados operacionais foi exportado. O inventário original mantém a coluna de aplicação não verificada: histórico não prova estado efetivo, idempotência ou que uma migração não tenha sido substituída posteriormente.

| Arquivo | Categoria | Evidência de histórico |
| --- | --- | --- |
| `docs/sql/autorizar-link-nativo819-rascunho.sql` | rascunho | Sem correspondência exata |
| `docs/sql/backup-funcoes-antes-v6.0.7.sql` | historico | Sem correspondência exata |
| `docs/sql/sincronizar-v6.0.7.sql` | alteracao-documentada | 20261206233411 (exata) |
| `docs/sql/v6.0.17-cadastro-integrado-dev21.sql` | alteracao-documentada | 20261208205909 (exata) |
| `docs/sql/v6.0.17-cadastro-unificado.sql` | alteracao-documentada | 20261208174706 (exata) |
| `docs/sql/v6.0.17-edicao-unificada-dev22.sql` | alteracao-documentada | 20261208210423 (exata) |
| `docs/sql/v6.0.17-exclusao-perfis-cargos.sql` | alteracao-documentada | 20261208201500 (exata) |
| `docs/sql/v6.0.17-perfis-dinamicos-dev19.sql` | alteracao-documentada | 20261208204438 (exata) |
| `docs/sql/v6.0.17-primeiro-acesso-individual.sql` | alteracao-documentada | 20261208175251 (exata) |
| `docs/sql/v6.0.17-reconhecer-importados.sql` | alteracao-documentada | 20261208185721 (exata) |
| `docs/sql/v6.0.17-tipos-acesso-dev20.sql` | alteracao-documentada | 20261208204955 (exata) |
| `docs/sql/v6.0.17-tipos-acesso.sql` | alteracao-documentada | 20261208200703 (exata) |
| `docs/sql/v6.0.8-identidade-antes.sql` | historico | Sem correspondência exata |
| `docs/sql/v6.0.8-identidade.sql` | alteracao-documentada | 20261207094024 (exata) |
| `supabase/producao/autorizar-previa-v1.sql` | script-producao-modulo | 20261207181403 (exata) |
| `supabase/producao/coletor-baixa-sugestao-v2.sql` | script-producao-modulo | 20261208121045 (exata) |
| `supabase/producao/coletor-conciliacao-fisica-v1.sql` | script-producao-modulo | 20261208163655 (exata) |
| `supabase/producao/coletor-conciliacao-fisica-v2.sql` | script-producao-modulo | 20261208163752 (exata) |
| `supabase/producao/coletor-correcoes-v3.sql` | script-producao-modulo | 20261208122802 (exata) |
| `supabase/producao/coletor-peso-superior-v1.sql` | script-producao-modulo | 20261208135411 (exata) |
| `supabase/producao/coletor-sugestao-etiquetas-v1.sql` | script-producao-modulo | 20261208142539 (exata) |
| `supabase/producao/coletor-sugestao-unidades-v1.sql` | script-producao-modulo | 20261208143249 (exata) |
| `supabase/producao/complementos-finalizados-v1.sql` | script-producao-modulo | 20261208162549 (exata) |
| `supabase/producao/conferencia-retiradas-v1.sql` | script-producao-modulo | 20261208163100 (exata) |
| `supabase/producao/designacoes-base-v1.sql` | script-producao-modulo | 20261208100115 (exata) |
| `supabase/producao/designacoes-homologacao-v1.sql` | script-producao-modulo | 20261208100428 (exata) |
| `supabase/producao/designacoes-preservar-cadastros-v1.sql` | script-producao-modulo | 20261208100905 (exata) |
| `supabase/producao/execucao-homologacao-v1.sql` | script-producao-modulo | 20261208110903 (exata) |
| `supabase/producao/gestao-somente-designacao-v1.sql` | script-producao-modulo | 20261208124049 (exata) |
| `supabase/producao/habilitacao-separadores-v1.sql` | script-producao-modulo | 20261208172529 (exata) |
| `supabase/producao/homologacao-gravacao-v1.sql` | script-producao-modulo | 20261207185630 (exata) |
| `supabase/producao/importar-pedidos-lote-v1.sql` | script-producao-modulo | 20261207180137 (exata) |
| `supabase/producao/importar-servidor-v1.sql` | script-producao-modulo | 20261207182336 (exata) |
| `supabase/producao/massa-coletor-dev-v1.sql` | massa-dev | 20261208115509 (exata) |
| `supabase/producao/massa-etiquetas-fisicas-dev-v1.sql` | massa-dev | Sem correspondência exata |
| `supabase/producao/massa-pesaveis-unidades-dev-v1.sql` | massa-dev | Sem correspondência exata |
| `supabase/producao/painel-consulta-v1.sql` | script-producao-modulo | Candidato: 20261208094115, 20261208094143; conteúdo divergente |
| `supabase/producao/reconciliar-origem-v1.sql` | script-producao-modulo | 20261208161809 (exata) |
| `supabase/producao/testar-designacoes-base-v1.sql` | teste | Sem correspondência exata |
| `supabase/producao/testar-designacoes-homologacao-v1.sql` | teste | Sem correspondência exata |
| `supabase/producao/testar-execucao-homologacao-v1.sql` | teste | Sem correspondência exata |
| `supabase/producao/testar-homologacao-gravacao-v1.sql` | teste | Sem correspondência exata |
| `supabase/producao/testar-importar-pedidos-lote-v1.sql` | teste | Sem correspondência exata |
| `supabase/producao/testar-importar-servidor-v1.sql` | teste | Sem correspondência exata |
| `supabase/producao/testar-massa-coletor-dev-v1.sql` | teste | Sem correspondência exata |
| `supabase/producao/testar-painel-consulta-v1.sql` | teste | Sem correspondência exata |

## Procedimento para manutenção

1. Identificar ambiente e commit; obter backup apropriado e verificar recuperação em ambiente isolado.
2. Conferir histórico, dependências, objetos e versões efetivas. O diretório supabase/producao refere-se ao módulo funcional de produção e separação, não ao ambiente oficial.
3. Não usar massas DEV, testes, rascunhos ou backups como migrações de implantação. Não reaplicar os arquivos históricos automaticamente.
4. Mudanças futuras devem ter uma migração nova e revisada, com autorização, plano de reversão ou correção, análise de grants/RLS e teste em ambiente isolado. Não reconstruir uma instalação do zero a partir desta lista.
5. As 40 migrações sem correspondência de conteúdo devem ser reconciliadas com fontes autorizadas antes de declarar a instalação reproduzível. Verificar também o candidato painel-consulta-v1 e massas específicas. Não copiar statements históricos com dados de pessoas para o Git.
6. Conferir `auditoria-banco-dev.md` e `auditoria-grants-dev.md` antes da promoção oficial.

Arquivo estruturado: [rastreabilidade-sql-dev.json](rastreabilidade-sql-dev.json). A verificação local testa a consistência dos hashes dos arquivos, não consulta o banco.

## Reconciliação específica do painel de produção

O arquivo `supabase/producao/painel-consulta-v1.sql` foi comparado com os comandos das duas migrações candidatas. A primeira, `20261208094115`, não possui o alias `p` na cláusula FROM da página. A segunda, `20261208094143`, difere do arquivo exclusivamente por `CREATE OR REPLACE FUNCTION` em vez de `CREATE FUNCTION`. O restante é idêntico, incluindo quebras de linha. Portanto, há 32 correspondências literais e uma equivalência documentada adicional, sem alterar as estatísticas originais de hashes. Não reaplicar: a forma CREATE isolada não é idempotente. A função atual foi encontrada no catálogo, com EXECUTE para service_role e sem EXECUTE para anon/authenticated; verificações de sessão e escopo identificadas estaticamente. A equivalência com o histórico não prova que a função atual não sofreu alterações posteriores. As massas, testes, rascunhos, backups e migrações sem arquivo idêntico continuam preservados.

### Evolução posterior do painel

A inspeção de 08/12/2026 identificou referência à massa adicional 999999990 na definição corrente de bigmais_exp_producao_painel_v1. A migração 20261208115509 (producao_massa_coletor_dev_v1) é uma referência posterior relevante. A equivalência histórica documentada acima não prova identidade da definição atual. Verificar toda a cadeia na restauração isolada; não reaplicar o script inicial.

## Complemento de 13/12/2026 — consulta de pós-venda

O arquivo `supabase/solicitacoes/posvenda-buscar-pedido-real-v1.sql` corresponde exatamente à migração DEV `20261213120350` (`posvenda_buscar_pedido_real_v1`): 3205 bytes, Git blob `14031ca619ec3a18f40176366fc9d68e47809a58`, SHA-256 `2ff5fddbad412dc99dd65c639676c455858cee9d4a4f0f75e528fd977ce9d76d`. Evidência obtida por consulta somente leitura ao histórico e comparação ao blob do GitHub. Inventário atualizado: 88 arquivos, 115 migrações, 65 arquivos com correspondência e 23 sem correspondência. Nenhuma reaplicação SQL.

## 13/12/2026 — cadastro privado do pós-venda

O arquivo `supabase/solicitacoes/posvenda-cadastro-privado-importacao-v1.sql` corresponde à migração DEV `20261213122722` (Git blob `92a943ce9a91aa5116fbdd6c27d8d6f323f7e4de`). Dados cadastrais isolados da produção, sem acesso direto pelos papéis da API. O importador real envia somente os campos necessários; o hash comercial anterior é preservado e o reenvio de lote antigo não substitui a versão cadastral atual. A conferência em navegador e a reimportação dos CSVs reais continuam necessárias.

## 13/12/2026 — nota fiscal zero

O arquivo `supabase/solicitacoes/posvenda-nota-fiscal-zero-pendente-v1.sql` corresponde à migração DEV `20261213123830` (Git blob `893700d23486ff700d211974d6c23cab1f79238e`). NF composta apenas por zeros é tratada como pendente na devolução e rejeitada na criação/edição de estorno. Importador normaliza após o hash original. SEQ, zeros à esquerda de números positivos e histórico mantidos. Sem atualização em massa dos pedidos anteriores.

## 13/12/2026 — busca de pedidos entre lojas autorizadas

O arquivo `supabase/solicitacoes/posvenda-busca-lojas-autorizadas-v1.sql` corresponde à migração DEV `20261213124348` (Git blob `8ba186187cbb8449d99f38e38a9a437656f1796f`). A RPC existente aceita loja nula para pesquisar exclusivamente no escopo de consulta e criação; a criação e a alteração de número do pedido conferem a loja de pedidos conhecidos. Sem alteração de dados existentes, permissões ou registros de produção. Pedidos ainda não importados exigem conferência posterior, ainda não implementada.

## 13/12/2026 — importação isolada de pós-venda

O arquivo `supabase/solicitacoes/posvenda-importacao-referencia-isolada-v1.sql` corresponde à migração DEV `20261213125013` (Git blob `8cf2bf0ca9e0b4f124606cf8b827aa66c5ef907d`). Referência privada por loja e pedido; sem gravação em pedidos, itens, designações ou mapas de produção. Reenvios conhecidos não sobrescrevem a referência. Consulta unificada por data de importação. Homologação com CSV real pendente.

## 13/12/2026 — validação de loja na importação de pós-venda

O arquivo `supabase/solicitacoes/posvenda-importacao-validar-loja-conhecida-v1.sql` corresponde à migração DEV `20261213125227` (Git blob `551b363a461f7729c1c9415213c1b507971ad07c`). Valida a loja de um pedido conhecido antes de gravar referência de pós-venda. Sem alteração de grants ou registros de produção. Pedidos desconhecidos ainda dependem da loja informada no arquivo e do escopo autorizado.

## 13/12/2026 — atualização da base global

O arquivo `supabase/solicitacoes/base-global-pedidos-escopo-v1.sql` corresponde à migração DEV `20261213130010` (Git blob `ff9da757c6e46292368b205cea7dea7a167ba21a`). Reaproveita permissão de importação sem concessões novas. Reenvio reconhecido por loja e arquivos originais, sem regressão de pedidos conhecidos. O importador central preserva registros operacionais e rejeita divergências de situações finais. Referências individuais legadas vazias na conferência anterior; tabela mantida por compatibilidade. Homologação HTTP real pendente.

## 13/12/2026 — alternativas de documento

O arquivo `supabase/solicitacoes/posvenda-documentos-ambiguos-v1.sql` corresponde à migração DEV `20261213130854` (Git blob `78f27a8fe96a47d0056707f1025bdb6348f62229`). Alternativas de CPF/CNPJ permanecem privadas, sem preenchimento automático em casos ambíguos ou de 8 dígitos. Reenvio do mesmo lote complementa cadastro sem documento da mesma importação. A escolha exige confirmação do operador no cadastro original. Sem dados pessoais em testes ou repositório.
