# Origem dos lotes oficiais — ensaio parcial de funções

Referência: d94c7d4711be94823095c2ccdab8634588f83486. Catálogo DEV consultado em READ ONLY; as três definições foram transformadas em memória e verificadas contra os hashes registrados. Nenhum corpo completo novo, dado, segredo ou credencial foi armazenado no GitHub público. O gerador local não consulta nem altera bancos.

## Primeira parcela

| Função | Ajuste |
| --- | --- |
| producao_lote_piloto_v1 | Predicado exige origem OPERACAO_OFICIAL_V1 e loja no array lojas_oficiais. |
| bigmais_exp_producao_homologar_v2 | Registra a origem oficial após importação concluída, mantém autorização, lock, hashes, escopo, reenvio e rejeição de origem distinta; remove o ramo de homologação fictícia. |
| bigmais_exp_producao_historico_v2 | Lista somente lotes oficiais concluídos, exige escopo para todas as lojas do lote, remove ramo fictício. |

Os nomes das funções e campos de resposta homologacao/piloto_real permanecem temporariamente por compatibilidade. O modo precisa ser validado no conjunto; NÃO substituir producao_piloto_real_ativo por true no oficial. Se modo real não confirmado, os dois endpoints alterados recusam a operação. A função de importação subjacente continua sem EXECUTE para os três papéis API; somente a entrada controlada permite service_role. Os grants dos três alvos foram conferidos no catálogo.

Verificação de transformação contra fontes atuais (não execução SQL): producao_lote_piloto_v1: 6 → 6 linhas; bigmais_exp_producao_homologar_v2: 39 → 27 linhas; bigmais_exp_producao_historico_v2: 18 → 14 linhas. Os hashes fixos detectam alterações de origem antes do ensaio. Os testes do gerador usam dados sintéticos.

## Uso futuro em ambiente privado e isolado

1. Exportar apenas as três definições atuais com nome, esquema, def=pg_get_functiondef e hash=md5(def), para JSON privado (não enviar ao GitHub). Conferir a origem autorizada.
2. Executar node scripts/preparar-origem-oficial.mjs /caminho/privado/funcoes.json /caminho/privado/ensaio.sql. O arquivo é criado sem sobrescrever, com permissão 0600 quando suportada.
3. Antes de testar, restaurar um clone descartável, instalar a base estrutural e as dependências com grants fechados. Conferir que a conexão não é com projeto ativo. A transação verifica os hashes das três definições existentes e requer confirmação explícita de ensaio, mas essa confirmação não substitui a verificação da conexão. Termina em ROLLBACK.
4. Validar importação autorizada e reenvio, lote de outra origem, sessão revogada, loja fora de escopo, histórico de lote multiloja, identificação reservada, tentativa de chamar a RPC de importação diretamente e ausência de dados de teste.

## Dependências ainda bloqueantes

O catálogo contém 26 funções com prefixo de produção. Além das três acima, o modo experimental, o predicado de designação, os contextos v1/v2, designação v1/v2, consulta de itens, validação de designação, coletor, consulta por área, painel v1/v2, departamentos e caminhos legados precisam ser reconciliados. Alguns ramos ainda contêm hashes e IDs de massa fictícia, que não podem virar alternativa operacional. Conferir funções auxiliares de importação, identidade e visão além desse recorte. Não fazer substituição global de texto ou habilitação geral do modo real.

A Edge deve manter autenticação do token no servidor, sessão, limites, normalização independente, revalidação de loja, prova HMAC vinculada aos arquivos e ao contexto e idempotência. O identificador da origem é atribuído pelo SQL, nunca aceito do navegador. A adaptação da Edge e o delta completo permanecem pendentes. Sem clone, backup recuperável e homologação real, não há liberação oficial.
