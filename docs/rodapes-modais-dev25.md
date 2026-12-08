# DEV25 — correção do empacotamento

Os commits DEV23 e DEV24 alteraram index.html e a folha rodapes-modais-dev23.css, porém a folha não estava na lista de arquivos do workflow de publicação. O workflow anterior concluiu com sucesso sem esse arquivo. Incluída a folha na lista e acrescentada validação de CSS/scripts locais referenciados por HTML no pacote público. Sem alterações de banco ou regras de negócio.
