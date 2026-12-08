# Homologação de segurança — testes negativos DEV

Data: 08/12/2026. Referência: 3d660529ce1e0ba0adb7cafa9a4868d07d11ccce. Somente leitura. Identidade fictícia confirmada sem conta e sem acesso vinculado; transações READ ONLY, SET LOCAL e ROLLBACK.

| ID | Cenário | Verificação | Esperado | Observado |
|---|---|---|---|---|
| SEG-01 | Sem identidade | pode_exp consultar | false | false |
| SEG-02 | Escopo operacional inexistente | loja_no_escopo_exp atendimento com loja inexistente | false | false |
| SEG-03 | Escopo operacional vazio | loja_no_escopo_exp atendimento sem lojas | false | false |
| SEG-04 | Regra auxiliar de administrador | loja_no_escopo_exp admin sem lojas | true | true |
| SEG-05 | Identidade fictícia confirmada ausente de auth.users e acessos_auth_exp | pode_exp consultar com papel authenticated | false | false |
| SEG-06 | Identidade fictícia | pode_exp gerenciar_usuarios com papel authenticated | false | false |
| SEG-07 | Identidade fictícia | EXISTS de solicitacoes com papel authenticated | false | false |
| SEG-08 | Identidade fictícia | EXISTS de storage.objects com papel authenticated | false | false |
| SEG-09 | Identidade fictícia | EXISTS de realtime.messages com papel authenticated | false | false |
| SEG-10 | Papel anon | auth.uid() IS NULL | true | true |
| SEG-11 | Papel anon | has_schema_privilege bigmais_exp USAGE | false | false |
| SEG-12 | Papel anon | EXISTS de storage.objects | false | false |
| SEG-13 | Papel anon | EXISTS de realtime.messages | false | false |

13 verificações aprovadas no contexto observado. A ausência de linhas não comprova isolamento em tabelas vazias. A simulação de claims não valida JWT, API, autorização de usuários ativos nem notificações reais. A regra auxiliar de escopo admin não concede acesso sem a autorização superior. Não houve alteração no banco. Dados de registros não foram retornados.

Evidência estruturada: [homologacao-seguranca-dev.json](homologacao-seguranca-dev.json). Roteiro de aceite: [homologacao-integrada.md](homologacao-integrada.md).
