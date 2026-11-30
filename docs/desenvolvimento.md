# Desenvolvimento e testes

## Padrão para novos módulos

Comece com `nome-modulo/index.html`, `estilo.css` e `nome-modulo.js`. Use arquivos globais apenas para recursos compartilhados e evite duplicar regras. Divida scripts por responsabilidade quando necessário. Registre a nova pasta na lista de diretórios públicos de `scripts/preparar-publicacao.py` e `scripts/validar-projeto.py`; revise também a lista do SW e as permissões do portal.

Preserve nomes de funções e contratos de dados durante refatorações. Não misture mudanças de regra de negócio com simples reorganização. Não crie dependências desnecessárias.

## Validação

Com Python 3.12 e Node.js 22 (ou versões compatíveis) instalados:

```bash
python3 scripts/validar-projeto.py
```

O mesmo teste roda no GitHub Actions, sem acesso à API. Verifica sintaxe JS (inclusive scripts embutidos), JSON conhecidos, referências locais estáticas, manifestos e dimensões dos PNG, entradas do pré-cache e igualdade das versões. Verifica ausência de `sync-bigmais.yml` no desenvolvimento. Não analisa todos os seletores CSS, rotas dinâmicas criadas por JS, bibliotecas externas, regras de negócio ou segurança da API.

## Testes manuais após cada publicação

- Versão exibida, console e carregamento das páginas.
- Login, sessão, permissões e logout.
- Entregas: filtros, comissões, relatórios e motorista.
- Solicitações: indicadores, menus, edição sem salvar, formulários, geração de textos e impressão.
- PWA: manifesto, instalação/atualização, cache e telas estáticas offline.
- Interface em computador e celular.

Não grave dados reais nem envie mensagens de teste enquanto não existir uma API isolada. Um servidor HTTP local não isola a API. Não use Clear site data em uma origem compartilhada sem entender o impacto.
