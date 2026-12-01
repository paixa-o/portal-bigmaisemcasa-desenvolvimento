# Publicação e versionamento

## Configuração única no desenvolvimento

No GitHub, repositório `paixa-o/portal-bigmaisemcasa-desenvolvimento` → Settings → Pages → Build and deployment → Source: **GitHub Actions**. Não configure o portal ativo. Não crie outro workflow de publicação a partir dos modelos sugeridos.

O arquivo `.github/workflows/atualizar-versao.yml` passa a concentrar versionamento, validação, preparação e publicação. Só executa para a `main` do repositório de desenvolvimento. Não usa `BIGMAIS_TOKEN` nem sincroniza com a produção.

O fluxo é disparado após um push (não pelo commit local isolado). O VS Code usa `git.postCommitCommand: sync` para sincronizar commits feitos pela interface. A mensagem pode incluir uma versão maior que a anterior (`vX.Y.Z`); sem ela, o patch é incrementado. O workflow mantém `global/js/config.js` e `sw.js` alinhados, valida o código e o artefato, registra a versão se necessário e publica o artefato validado. A publicação explícita evita depender de um novo build provocado por um commit do robô. Documentação e ferramentas não são incluídas no artefato. A partir da v4.3.19, `scripts/publicacao-dev.txt` é a lista explícita de arquivos permitidos; arquivos legados permanecem no repositório, mas não no artefato. A validação do artefato continua obrigatória.

## Como confirmar

Confira as etapas `preparar` e `publicar` em Actions. Ambas devem ficar verdes. Se a validação falhar, abra o passo com erro, corrija os arquivos, faça um novo commit com versão maior que a registrada no commit anterior (ou deixe o workflow incrementar o patch) e confira a nova execução. A versão publicada anteriormente permanece enquanto a nova publicação não for concluída.

Se houver um commit automático de versão, execute `git pull --ff-only origin main` com o diretório limpo antes de novas alterações. Em caso de falha na publicação depois do commit automático, use Actions → fluxo de desenvolvimento → Run workflow na `main`, após confirmar que ela contém a versão correta. A execução manual não incrementa a versão; destina-se à republicação de código validado. Não use `[skip ci]` em commits de trabalho.

## Recuperação

Se precisar voltar atrás, preserve uma referência Git da última versão funcional. Reverta os commits necessários, inclusive eventual commit de versão automático, e publique com uma **nova versão maior** que a anterior, para que os navegadores não reutilizem o cache antigo. Não use `git push --force` nem restaure arquivos de produção sem conferir o destino. Caso haja dúvida, solicite apoio antes de reverter.

## Produção

Esta automação é específica do ambiente de desenvolvimento. A migração para o portal ativo exige revisar nomes de cache, escopo, API, automações institucionais e testes de aceitação. Não copie configurações de desenvolvimento diretamente para produção.
