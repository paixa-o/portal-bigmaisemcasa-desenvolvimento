# Reversão específica — 7.2.0

Referência oficial anterior: frontend 1a637ce48ab70e5dc5a5615d628e7b156a26810c, Edge bigmais-producao versão 9 com verify_jwt=true. Definições SQL anteriores: ../02-definicoes-anteriores.sql.txt (protegidas). Catálogo anterior: [{"codigo":"importar_pedidos_producao","descricao":"Importar pedidos"}].

Em caso de incidente: interromper novas importações, avaliar registros criados após lançamento, reverter frontend e serviço para as versões registradas conforme necessidade e restaurar funções anteriores de forma transacional, revogando a execução das novas RPCs se necessário. Não excluir tabela de cadastro privado nem pedidos já importados. A reversão do software não equivale a restauração de dados; não é backup integral. Ensaio SQL aprovado: 49116978515. Ensaios anteriores corrigiram a reconstrução de dois constraint triggers não relacionados e o formato sintético de cabeçalho/item. Nenhum dado oficial foi exportado.
