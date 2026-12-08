# Inventário estrutural e consolidação segura

Referência inicial: `58287ee`. Inventário de 28 CSS, 46 SQL e 6 entradas HTML em `docs/inventario-estrutura.json`. As dimensões dos CSS são uma fotografia da referência, não limites impostos a futuras alterações.

## CSS

O comando `npm run audit:estrutura` lista candidatos textuais a duplicidade, com arquivo, seletor e linhas. Não remove regras e não interpreta especificidade, contextos de mídia, camadas ou ordem da cascata. A suíte protege a sequência e o atributo media das folhas de estilo declaradas nas entradas HTML (não os estilos in-line nem importações CSS). Atualizações planejadas na ordem exigem revisão do inventário e regressão visual.

## SQL

A classificação preliminar por nome e caminho distingue:
- rascunho: 1
- historico: 2
- alteracao-documentada: 11
- script-producao-modulo: 21
- massa-dev: 3
- teste: 8

A categoria script-producao-modulo refere-se à área funcional Produção, não ao ambiente de produção ativo. Nenhum arquivo foi movido, reescrito ou executado. Todos os estados de aplicação são não verificados. Antes de uma migração consolidada, conferir histórico real do ambiente de desenvolvimento, dependências, definições efetivas, permissões e backups. Não aplicar scripts por ordem alfabética.

## Verificação automatizada

`npm test` passa a conferir inventário, ordem CSS declarada e exclusão de SQL e diretórios internos da lista de publicação. A análise é estática, não uma auditoria de segurança do banco nem homologação visual. Não altera os recursos publicados.
