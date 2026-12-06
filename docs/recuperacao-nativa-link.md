# Recuperação nativa por link — proposta DEV (não publicar ainda)

## Objetivo
O responsável valida presencialmente ou por canal conhecido a identidade do funcionário e entrega individualmente um link de recuperação do Supabase Auth. O funcionário não necessita de e-mail pessoal; mantém o usuário/chapa e a conta interna existente. O link é uma credencial temporária: não publicar em grupos, tickets ou logs.

## Mudança de estratégia
Esta é uma alternativa ao reset administrativo personalizado do rascunho anterior. A mudança de senha é realizada pelo próprio usuário autenticado pelo mecanismo nativo. Não usar a chave administrativa para alterar sua senha a partir da página pública. Preservar as sete operações existentes da Edge Function e a versão publicada 8.18.

## Parte preparada
- recuperar-senha.html: página isolada com identidade visual do portal, duas entradas de senha e retorno ao login.
- global/js/recuperar-senha-nativo.js: recebe sessão nativa de recuperação, limpa fragmento da URL, confirma a identidade pelo Auth, permite alteração da própria senha e solicita logout global. Não persiste tokens, não usa chave administrativa, não inclui bibliotecas remotas.
- Testes simulados (sem conta real): fluxo de sucesso, ausência de link, confirmação divergente, sessão inválida, alteração recusada, resposta com identidade divergente e falha de logout. Todos produziram os estados esperados. Testes de sintaxe e associação dos seis identificadores HTML concluídos.

## Pendências antes de publicar
1. Definir e revisar a emissão nativa administrativa do link, com autorização no servidor e confirmação da identidade; ainda não há gerador integrado nem link real emitido. O método oficial generateLink aceita o e-mail interno da conta e não envia e-mail automaticamente. Não confundir com a opção de enviar e-mail de recuperação.
2. Confirmar a URL exata de retorno permitida no projeto experimental e as configurações nativas de recuperação (expiração, uso único, reautenticação). Não abrir redirecionamentos genéricos.
3. Adaptar a fila/interface administrativa do rascunho anterior para o link nativo e desativar referências ao reset personalizado ainda não publicado. Não mesclar este PR enquanto contiver operações ainda indisponíveis.
4. Testar no ambiente experimental com uma conta descartável: abertura em outro dispositivo, link expirado/reutilizado, nova senha, senha anterior, refresh tokens e validade de JWT já emitido. Verificar risco de pré-visualização de links por aplicativos de mensagem. Logout global não garante invalidação imediata de JWTs emitidos.
5. Confirmar ausência de regressões em login, ativação e demais módulos. Somente então avaliar publicação. Não houve alteração de configuração do Auth, de usuários, de senhas ou da Edge Function nesta etapa.

Referências: https://supabase.com/docs/reference/javascript/auth-admin-generatelink ; https://supabase.com/docs/reference/javascript/auth-updateuser ; https://supabase.com/docs/guides/auth/sessions ; https://supabase.com/docs/guides/auth/sessions/implicit-flow .
