# Formulários administrativos de acesso

Extração das regras de seleção, dependências e bloqueios dos controles de conta existente, perfil personalizado e nova conta para `global/js/administracao/formularios-acesso.js`. A ordem de aplicação de dependências é mantida por formulário, incluindo as diferenças de consulta de entregas e o bloqueio final de permissões herdadas. Os adaptadores mantêm o acesso ao estado do controlador; os demais controles de identificação, tipo de acesso, loja e seleção de perfil continuam no controlador.

Quatro testes de equivalência exercitam estados de seleção, concessão, administração, edição, herança e campos ausentes contra as regras anteriores. Os testes simulam controles; não substituem homologação visual e com sessões reais. Não há alteração de RLS, banco, autorização no servidor ou produção. O novo módulo integra a lista de publicação e a chave de cache do controlador foi atualizada.
