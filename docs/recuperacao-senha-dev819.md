# Recuperação de senha — DEV 8.19 (não publicar ainda)

A interface de recuperação de conta operacional ativa está preparada nesta branch de revisão. A função de servidor **bigmais-recuperacao-dev** ainda não está publicada. Não fazer merge para a branch de publicação enquanto a função não estiver disponível e validada.

## Contrato de integração

POST JSON com `op` e `dados`:
- `emitir`: autenticação do operador no servidor; dados `auth_id`, `revisao`. Resultado: `ok: true`, `login`, `codigo` (prefixo r- e 32 caracteres hexadecimais), `expiraMinutos: 30`.
- `recuperar`: dados `login`, `codigo`, `senha`. Resultado: `ok: true` somente após confirmação da alteração pelo servidor.
- Falhas: `ok: false`, mensagem genérica e sem revelar existência de contas.

RPCs experimentais já existentes e restritos ao servidor: `bigmais_exp_emitir_recuperacao_dev818`, `bigmais_exp_consumir_recuperacao_dev818`, `bigmais_exp_confirmar_recuperacao_dev818`. A autorização de emissão deve preservar ator, alvo, revisão, permissão de redefinição, escopo global e conta protegida. O segredo de servidor nunca deve ir ao navegador. Nenhum código, senha ou token deve ser gravado em logs.

## Pendências bloqueantes
- Publicação e revisão da função de servidor por meio autorizado. A tentativa de publicação anterior foi bloqueada pela ferramenta.
- Validar concorrência entre emissão, consumo e confirmação (não permitir nova emissão enquanto uma alteração estiver em andamento; tratar falha com procedimento auditado). Verificar política de revogação de sessões do Auth e tokens ainda válidos.
- Teste de ponta a ponta apenas com conta descartável e autorizada: emissão, substituição, expiração, tentativa por operador sem permissão, conta administrativa, login errado, código inválido, consumo único, mudança efetiva de senha e auditoria. Conferir também primeiro acesso de 48 horas e menu de contas inativas.
- Conferir a aparência e a navegação no navegador e atualizar a branch de publicação somente depois de aprovar os testes.

Não alterar senhas reais durante validação. Produção permanece intacta.
