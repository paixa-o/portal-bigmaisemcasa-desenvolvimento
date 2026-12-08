# Consolidação de cadastros e contratos de acesso

Seis regras foram extraídas do controlador para os módulos existentes `global/js/administracao/cadastros.js` e `global/js/administracao/formularios-acesso.js`: montagem de cadastro de lojas e entregadores, montagem de atualização de acesso existente, assinatura para detecção de mudanças, mensagens de erro de cadastro e acesso e condição de alteração de situação de funcionário. Preservados campos, identidade, revisões, permissões, limites e mensagens. Não foram alterados nomes de exibição, tipos de acesso, gravações, layout, contratos RPC ou autorização no servidor. O estado e eventos dos formulários permanecem no controlador.

Cinco testes de equivalência com referências congeladas e dados fictícios cobrem valores válidos e inválidos, perfis, lojas, permissões, tarifas e alterações de situação. A homologação real de cadastro, reativação e perfis continua pendente. Sem alteração de banco ou produção. Cache atualizado.
