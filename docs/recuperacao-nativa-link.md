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

## Avanço de 06/12/2026
- Interface de administração e fila adaptadas para gerar/copiar link nativo. Primeiro acesso restaurado com os handlers e diálogos da base 8.18; nenhuma chamada do reset personalizado continua no JavaScript.
- Rascunho de autorização no banco: docs/sql/autorizar-link-nativo819-rascunho.sql (não aplicado). Escopo do administrador, conta ativa não administrativa, revisão de cadastro, intervalo de emissão de 60 segundos e registro da autorização. Não altera senha.
- Rascunho do servidor: docs/edge/bigmais-portal-dev-link-nativo-rascunho.ts (não implantado). Mantém integralmente as sete operações existentes; inclui a fila e geração nativa de link, sem receber nova senha na operação administrativa.
- Oito cenários simulados dos novos handlers: pedido, entrada inválida neutra, listagem, encerramento, ausência de sessão, permissão negada, retorno nativo fictício e rejeição de domínio inesperado. Todos apresentaram o comportamento esperado. Sintaxe do JS da interface e 17 IDs conferidos. Não equivalem à compilação Deno/TypeScript nem ao teste real com Supabase Auth.
- URL de retorno exclusiva do ambiente experimental: https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento/recuperar-senha.html . Conferir em Authentication > URL Configuration > Redirect URLs, sem alterar Site URL nem retirar URLs atuais.
- A autorização SQL e o servidor ainda não foram aplicados/publicados; não mesclar PR, não emitir links reais e não alterar a versão 8.18 até concluir validação. Nenhum usuário ou senha foi alterado.

## Publicação experimental — 06/12/2026
- A URL de retorno foi cadastrada pelo responsável no Dashboard do projeto experimental.
- A autorização SQL foi aplicada e sua permissão exclusiva de servidor conferida. A Edge Function bigmais-portal-dev versão 2 foi publicada; o código obtido do servidor corresponde ao rascunho de link nativo. As sete operações anteriores foram preservadas.
- A publicação da interface DEV é necessária para o teste de ponta a ponta. O workflow inclui exclusivamente a nova página e seu JS na lista de arquivos públicos; os rascunhos SQL e Edge não integram o site.
- Esta publicação é somente para homologação, não é aprovação do reset nem autorização para publicar em produção. Não foram emitidos links reais nem alteradas senhas durante a implantação. Testar com conta descartável autorizada; verificar recuperação, senha anterior, expiração/reutilização e sessões antigas. A documentação do reset personalizado anterior é histórica e não deve ser usada para implantação.

## Homologação aprovada pelo responsável — 06/12/2026
- Publicação DEV Supabase 8.19 confirmada, incluindo a melhoria de mensagens de erro do Auth (same_password, weak_password e limite de tentativas). Commit da correção: 1c7159763d0a7e40916578f476794dd33f28af55; execução 47681774898 concluída com sucesso.
- Evidência em tela e logs: alteração de senha HTTP 200 às 14:52:49 (UTC-3), logout HTTP 204 às 14:52:50. O responsável informou que todos os testes de homologação passaram, incluindo acesso com nova senha, rejeição da senha anterior, reutilização do link, preservação de permissões/lojas, comportamento das sessões anteriores e encerramento da fila.
- A confirmação de homologação é do responsável; não representa teste automatizado de todas as operações. Aprovado para preparação de migração, sem autorizar mudanças imediatas no ambiente de produção. Verificar dados atuais, URLs antigas, ambiente de destino, backup e reversão antes da publicação.
