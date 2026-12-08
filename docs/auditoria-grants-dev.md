# Revisão de grants, funções privilegiadas e canais — DEV

08/12/2026. Inspeção estática somente leitura. Referência de código: f9a415daf6f57cb724f4d60f79426a0082aa421a.

## Funções e papéis

59 funções SECURITY DEFINER com EXECUTE para anon ou authenticated (58 public e 1 bigmais_exp); 3 com grant anon. Não somar os números de grants como funções distintas. O inventário por assinatura está em `auditoria-grants-dev.json`. Todas têm search_path explicitamente configurado. Não foram encontradas referências textuais a user_metadata nas definições desse conjunto; 21 não contêm chamada textual direta a auth.uid(), podendo delegar a autorização a helpers. Ausência/presença textual não comprova segurança. Revisar a cadeia de chamadas e testes de escopo por papel.

### Funções com grant anon

- `bigmais_exp_minhas_entregas_dev812`: fluxo público de consulta individual. A definição contém validação de parâmetros, identificação por chapa, limite de tentativas por identidade, sessão temporária armazenada por hash, validação de situação ativa e filtro de lançamentos por entregador. Testar isolamento, abuso, expiração, bloqueio de inativos e privacidade; não executar contra dados reais. Não revogar antes de garantir compatibilidade da página individual.
- `bigmais_exp_nomes_entregadores_dev812`: fornece nomes e identificadores de entregadores ativos elegíveis. Exposição intencional para o seletor existente; avaliar minimização e aceitação de risco com responsável antes da publicação oficial.
- `rls_auto_enable`: retorno event_trigger; não é RPC operacional comum. Conferir necessidade do grant no contexto do gatilho e da plataforma antes de revogar.

## Tabelas, arquivos e eventos

- Única tabela operacional com grant direto: solicitacoes, authenticated, RLS habilitada, política SELECT por loja usando helper pode_exp. Verificar privilégios por operação e escopo efetivo do helper.
- Um bucket, privado; nenhuma política de Storage encontrada em pg_policies. Verificar acesso via Edge Functions, escopo e URLs assinadas. Bucket privado não comprova autorização de download.
- Realtime: política SELECT para authenticated, restrita a broadcast e tópico do auth.uid(); testar duas sessões distintas e expiração/revogação.
- Visão producao_identidades_separacao_v1: security_invoker=true, sem grant SELECT aos dois papéis.

## Pendências para homologação

Revisar individualmente as funções autenticadas e helpers, testar usuário sem autorização, loja diferente, perfil restrito, revogação, acesso individual, arquivos privados e canal de outro usuário com contas de teste. Alerta de proteção de senhas vazadas permanece aberto. Não houve mudança de grants, RLS, funções, dados ou produção. Não considerar a auditoria concluída.
