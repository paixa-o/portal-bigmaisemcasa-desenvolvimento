# Consolidação de criação de contas e alteração de perfis

Quatro funções foram extraídas para global/js/administracao/formularios-acesso.js: preparação de conta nova, confirmação local de senha, resumo de impacto de perfil e validação de resultado de gravação. Mantidos os tipos de acesso, obrigatoriedade de CPF/lojas/permissões, normalização, tarifas, validação de seis caracteres e 72 bytes, mensagens e ordem de verificações. A confirmação do administrador, as RPCs, a gravação e a coordenação continuam no controlador. A preparação da conta retorna erro e aba em vez de manipular o DOM. Não altera a política de autenticação nem a autorização no servidor.

Quatro testes de equivalência com dados fictícios cobrem combinações de tipo, separação, vínculo, lojas, atuações, senha e respostas de perfil. A homologação de cadastro, recuperação, sincronização de perfis vinculados e acesso efetivo permanece necessária. Sem alteração no banco ou no ambiente de produção.
