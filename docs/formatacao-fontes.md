# Validação da formatação de fontes

A branch `refatoracao/formatacao-fontes` é isolada do ambiente publicado.
O workflow de formatação instala a versão de Prettier declarada no package.json, verifica a estabilidade da formatação e a árvore sintática com `--debug-check`, valida JavaScript com Node e executa os testes existentes do coletor. Somente arquivos aprovados são registrados na branch candidata. O relatório JSON lista arquivos formatados, inalterados, reservados ou rejeitados.

HTMLs com verificações literais no workflow de publicação e config.js permanecem reservados nesta fase. Os scripts SQL históricos e funções de servidor também não são reformatados. O workflow não promove automaticamente o resultado ao desenvolvimento ou ao oficial.

Após validar o relatório e o diff, integrar apenas o candidato aprovado. A homologação visual e funcional continua obrigatória. A formatação não é uma auditoria de segurança ou uma modularização.

## Escopo de homologação

A comparação visual deve incluir login, administração, solicitações, entregas, horas e coletor. Não alterar regras de negócio durante esta etapa.
