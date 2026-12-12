# Comunicados de novidades do portal

A janela é aberta após autenticação bem-sucedida no portal principal (inclusive sessão restaurada) e pode ser reaberta pelo botão do cabeçalho. O texto é comum a todos; não concede permissões. Não inclui as aplicações independentes de coletor e consulta pública de entregas.

A confirmação "Entendi" grava somente um marcador por ambiente, UUID de conta e ID editorial no armazenamento local do navegador. Não é comprovante de leitura, não sincroniza entre dispositivos e não grava dados no Supabase. "Ler depois", Escape e encerramento de sessão não confirmam. Caso o armazenamento esteja bloqueado, a confirmação vale somente durante a página atual.

A cada mudança significativa, editar PORTAL_COMUNICADO_ATUAL em global/js/novidades-portal.js: novo id único, título, introdução, blocos, encerramento. Atualizar o parâmetro de cache do script no index.html e revisar o comunicado antes da liberação oficial. Correções pequenas preservam o id. Verificar que os módulos descritos foram de fato liberados no ambiente de destino. O comunicado atual é candidato à liberação integrada, ainda em DEV; não afirma data ou número oficial de versão não confirmados.

Testes: npm test inclui novidades-portal.test.mjs. Validar também a aparência e o comportamento em computador/celular, com contas diferentes e sessão restaurada.
