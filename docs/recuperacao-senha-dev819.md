# Recuperação de senha — DEV 8.19 (rascunho, não publicar)

## Fluxo restaurado
O Google Apps Script original (5.0.9, ResetSenhaWebDev.js, R29) separa solicitação, administração da fila e emissão do código. A solicitação não emite código, altera senha nem revoga sessão. A interface restaura Primeiro acesso / Já tenho um código e Esqueci minha senha, o painel de pedidos pendentes e a emissão direta pelo menu do funcionário. A fila usa a tabela migrada bigmais_exp.solicitacoes_reset_senha: 120 registros históricos resolvidos preservados. Limite global de 10 solicitações válidas em 60 segundos e intervalo de 24 horas por usuário; duplicatas pendentes bloqueadas e resposta neutra para contas desconhecidas. A fila foi testada em transação revertida no projeto experimental; zero pedidos novos de teste permaneceram.

## Contrato de integração (ainda não publicado)
Usar a função existente bigmais-portal-dev, preservando todas as operações atuais. **Não mesclar este PR nem publicar a interface** até a revisão e publicação autorizada dos handlers no servidor e aprovação dos testes. As chamadas são POST JSON com op e dados. Operações administrativas exigem JWT válido, identidade verificada no servidor e permissão redefinir_senhas com escopo autorizado; nunca confiar no ator indicado pelo cliente.
- solicitarRedefinicaoDev819: dados login; resposta neutra ok:true; não retorna existência, status, identificação nem código.
- listarRedefinicoesDev819: dados vazios; retorna ok:true e solicitacoes (até 100 pedidos pendentes autorizados). RPC retorna id, usuario_id, nome, loja, solicitado_em, auth_id, ativo, perfil, revisao, login.
- encerrarRedefinicaoDev819: dados id,status (Atendida/Recusada); ok:true somente se confirmado.
- emitirRecuperacaoDev819: auth_id,revisao; ok:true, login,codigo (r- e 32 hex),expiraMinutos:30.
- recuperarSenhaDev819: login,codigo,senha; ok:true somente após confirmação da alteração pelo servidor.
- Falhas: ok:false, mensagem genérica, sem divulgar existência de contas em rotas públicas.

RPCs de fila instalados e restritos ao service_role: bigmais_exp_solicitar_reset_dev819(text), bigmais_exp_listar_reset_dev819(uuid), bigmais_exp_encerrar_reset_dev819(uuid,text,text). O ator deve ser derivado de identidade verificada. Nenhum desses RPCs altera senha. RPCs de recuperação existentes: bigmais_exp_emitir_recuperacao_dev818, bigmais_exp_consumir_recuperacao_dev818, bigmais_exp_confirmar_recuperacao_dev818. Não expor chaves secretas ou conteúdo de credenciais em logs ou no navegador.

## Bloqueios antes de publicar
- A publicação da função de recuperação foi bloqueada anteriormente. A função principal permanece intocada. Não há handlers novos ativos.
- Proteção de reemissão durante consumo instalada em DEV (migração proteger_reemissao_durante_recuperacao_dev819): teste transacional confirmou bloqueio enquanto há consumo sem resultado, reemissão após falha confirmada e invalidação do código anterior. Zero registros de recuperação de teste permaneceram. RPC de emissão continua inacessível a anon e authenticated.
- Continua pendente tratar interrupção do servidor sem resultado final, com revisão auditada antes de liberar reemissão. Não liberar por timeout sem determinar se a alteração ocorreu.
- Revogação de sessões: conforme https://supabase.com/docs/guides/auth/sessions, JWTs já emitidos podem permanecer válidos até expirar. Verificar a duração efetiva e testar tokens antigos após recuperação; se for exigido bloqueio imediato, validar a existência da sessão nos pontos de autorização sensíveis. Não afirmar revogação imediata sem esse teste.
- Revalidar segurança e limites de tentativas de código.
- Testar com conta descartável autorizada: pedido duplicado, expiração, reemissão, uso único, operador sem permissão, conta protegida, senha nova, sessões antigas, auditoria, encerramento da fila e regressões do primeiro acesso.
- Testar visualmente no navegador e somente então publicar a interface. Nenhuma senha real deve ser usada nos testes. Produção permanece intacta.
