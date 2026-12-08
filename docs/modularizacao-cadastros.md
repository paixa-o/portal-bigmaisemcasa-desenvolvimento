# Regras de cadastro e vínculos administrativos

Extração de cinco regras para `global/js/administracao/cadastros.js`: identificação de conflitos de CPF e chapa, reconhecimento de conta importada, sugestão de nome de exibição, resumo do escopo de lojas e validação do retorno de cadastros. Adaptadores preservam a interface existente, as condições de acesso aos formulários e o tratamento de erros. Nenhum dado real é usado nos testes.

A suíte `tests/cadastros-administrativos.test.mjs` compara com as funções anteriores em cenários sintéticos, incluindo divergências e duplicidades. O novo arquivo integra o contrato de publicação e a chave de cache do controlador foi atualizada. Nenhuma migração, alteração de RLS, regra de autorização, alteração visual ou publicação de produção. Os testes de equivalência não substituem homologação do fluxo de reconhecimento de conta e edição cadastral.
