# Portal Bigmais em Casa — Desenvolvimento

Portal web estático de apoio às operações do e-commerce. HTML, CSS e JavaScript tradicionais, GitHub Pages e integração com Google Apps Script/Planilhas.

## Como atualizar

1. Abra **somente** o repositório `portal-bigmaisemcasa-desenvolvimento` no VS Code, na branch `main`.
2. Execute `git pull --ff-only origin main` antes de iniciar novas mudanças.
3. Faça as alterações. Se Python 3 e Node.js estiverem disponíveis, execute `python3 scripts/validar-projeto.py` antes do commit.
4. Faça o commit pelo painel de controle do código-fonte do VS Code. A configuração local do projeto sincroniza automaticamente. Use a versão desejada na mensagem (ex.: `fix: ajusta formulário v4.3.2`) ou deixe o workflow incrementar o patch.
5. Na aba Actions, confira o fluxo **Validar, versionar e publicar desenvolvimento**. A publicação só acontece após as verificações.
6. Acesse o portal de desenvolvimento e aceite a atualização do PWA quando for seguro.

O GitHub Pages precisa estar com a fonte **GitHub Actions**, e não Deploy from a branch. Consulte [publicação](docs/publicacao.md).

## Documentação

- [Arquitetura e organização de arquivos](docs/arquitetura.md)
- [Padrões de desenvolvimento e testes](docs/desenvolvimento.md)
- [Integração com a API](docs/api.md)
- [Permissões e segurança](docs/permissoes.md)
- [Publicação, versionamento e recuperação](docs/publicacao.md)
- [Histórico de alterações](CHANGELOG.md)

## Limites e cuidados

O código de desenvolvimento ainda usa a API de produção. Não execute operações de escrita com dados de teste. O repositório e o cache de desenvolvimento são separados, mas isso não isola automaticamente a API, as planilhas ou o armazenamento local de sites na mesma origem. Não inclua credenciais em arquivos públicos. O código do Apps Script não está incluído nesta referência; a segurança no servidor não foi auditada.

O módulo de produção está reservado, com arquivos vazios na referência v4.3.0. As ferramentas de validação não substituem os testes funcionais no navegador.
