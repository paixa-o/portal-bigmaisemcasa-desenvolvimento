# Contratos de acesso e dependências administrativas

Extração de seis funções de `portal-supabase.js` para `global/js/administracao/regras-acesso.js`: validação do contexto autenticado, resposta de contas e catálogo de modelos, além de dependências de consulta para administração, cadastros e solicitações. Os adaptadores conservam nomes e assinaturas das chamadas originais; catálogos e funções de concessão são fornecidos pelo controlador. As dependências de entregas e os bloqueios finais dos formulários continuam no controlador.

Seis testes de equivalência usam as funções anteriores como referência, incluindo permissões protegidas, campos ausentes, lojas repetidas, perfis inválidos, três prefixos de formulário e estados de seleção/desabilitação. Não altera autorização no servidor, RLS, banco, regras de negócio ou produção. Homologação visual e testes com sessões reais continuam necessários.
