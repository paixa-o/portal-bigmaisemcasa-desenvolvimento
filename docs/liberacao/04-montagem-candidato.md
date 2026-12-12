# Montagem isolada do candidato oficial — 12/12/2026

O script scripts/montar-candidato-oficial.mjs cria um diretório novo fora do repositório a partir da lista pública DEV, com versão provisória v6.0.17-rc1, URL/CSP do projeto oficial, chave publicável já existente no frontend oficial v6.0.10 (não é segredo), callbacks oficiais, namespaces de sessão/cache/fila do coletor e consulta de entregas separados. Preserva a rota antiga de motorista, recursos locais, comunicado de novidades e contratos RPC/Edge; mantém comunicação em ensaio. Não usa a API de aplicação, não altera bancos, não envia mensagens, não publica nem entrega artefato público. Workflow dedicado só tem permissão de leitura e remove diretório temporário. Não abrir o candidato contra o banco oficial durante preparação.

Verifica referências DEV, sintaxe JS, versão/metadados, rotas, ausência de segredos reconhecíveis e recursos locais; gera inventário SHA-256. Ainda precisa de execução bem-sucedida em CI. Não valida diferenças semânticas de hotfix, integração com banco, estilo/labels de homologação, autorização e segurança de RPCs, cache final/versão de lançamento e envio oficial. Sufixos -dev em nomes de RPC/Edge são contratos de compatibilidade, não substituídos indiscriminadamente. Decidir e validar nomes dos novos serviços antes do pacote final. Não remover modo ensaio até a liberação aprovada.

## Produção: dependências reais identificadas

- bigmais_exp.producao_piloto_real_ativo() retorna true no DEV.
- bigmais_exp.producao_lote_piloto_v1(r, loja) exige origem PILOTO_REAL_DEV_V1 e inclusão da loja no array lojas_piloto.
- bigmais_exp.producao_exigir_lote_v2 valida array de 1 a 2000 pedidos, limite de tamanho e escopo de lojas distintas. Preservar essa proteção.
- Handler v19 e interfaces dependem de piloto_real e homologacao. Não trocar flags isoladamente, nem criar lote fictício no oficial. Adaptar cadeia de importação, consulta, designação, execução e histórico de forma consistente, preservar provas, sessão, permissões e idempotência.

## Barreira atual

O pacote é exclusivamente ensaio estático, não candidato liberado. Restam consolidação de SQL e serviços, comparação hotfix, backup recuperável e teste isolado. O código oficial permanece no commit 8d72085. Não foi feita publicação oficial.
