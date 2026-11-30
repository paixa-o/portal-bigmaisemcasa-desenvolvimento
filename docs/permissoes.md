# Permissões e segurança

O front-end usa os perfis e cargos configurados em `global/js/config.js` e a lógica de `global/js/permissoes.js`. A hierarquia inicial vai de 1 a 6. O sistema também permite perfis personalizados; as permissões padrão não representam necessariamente todos os usuários atuais. Sessões são gerenciadas em `global/js/sessao.js`.

- Consulte as regras efetivas do perfil antes de alterar visibilidade de módulos ou botões.
- Não altere chaves de armazenamento de sessão inadvertidamente. Sites na mesma origem podem compartilhar `localStorage` mesmo quando as pastas e os caches são diferentes.
- Controle de acesso na interface não substitui autenticação e autorização verificadas no servidor.
- Não exponha senhas, tokens, dados pessoais ou listas de clientes em commits, logs ou documentação. O GitHub Pages serve recursos públicos; `.gitignore` não remove arquivos já versionados.
- Antes de migrar para produção, auditar o Apps Script: autenticação, permissões por loja/cargo, proteção de operações de escrita, política de senhas, dados pessoais e backups.

O isolamento de repositórios não equivale a isolamento de dados. A API é compartilhada na referência analisada. A documentação não certifica a segurança do ambiente.
