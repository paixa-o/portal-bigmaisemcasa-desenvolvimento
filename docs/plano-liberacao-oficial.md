# Plano consolidado de liberação oficial

Data: 08/12/2026. Situação: candidato funcional homologado pelo responsável (114/114 verificações), ainda não autorizado para publicação. Referência DEV: 65472a8eeb764c0a64af16f627e1c2f6806f2f91 (CI aprovado). Referência do repositório oficial main: 8d7208536be86b2fa7d935dae517d2cf75227a46 (v6.0.10; confirmar implantação efetiva antes da janela). Manifesto DEV: v6.0.16, com revisões posteriores de módulos e sessão. Não confundir versão do manifesto com todas as revisões de assets.

## Evidência complementar de segurança

Dois testes negativos em DEV retornaram SQLSTATE 42501: autorização de recuperação sem identidade e contexto administrativo sem identidade. Duas RPCs de autorização de recuperação examinadas possuem EXECUTE apenas para service_role entre os três papéis consultados. A inspeção confirma proteção da conta administrativa, revisão cadastral e autorização de delegação. Não comprova expiração/reuso de links, revogação de JWT ou todos os fluxos autenticados. Não foram consultadas credenciais, registros pessoais ou conteúdo de documentos.

## Comparação estrutural DEV versus oficial

Catálogos PostgreSQL consultados em leitura. Esquema operacional bigmais_exp, funções desse esquema e funções public com prefixo bigmais_exp_. Tabelas: DEV 38, oficial 28; 10 ausentes no oficial. Colunas: DEV 329, oficial 199; 130 adicionais no DEV; 199 comuns coincidiram em tipo, nulabilidade e default de catálogo. Funções: DEV 142, oficial 120; 108 definições com hash idêntico por assinatura, 12 divergentes, 22 presentes somente no DEV; nenhuma exclusiva do oficial nesse recorte. Não comprova igualdade de grants, constraints, índices, triggers, policies, dependências ou dados. Serviços Edge: DEV 7, oficial 5; produção/coletor ainda precisa ser implantado/configurado no oficial e legado experimental não deve ser promovido sem necessidade comprovada. Histórico de migrações distinto; não reaplicar histórico DEV inteiro, massas de homologação, importações, operações de limpeza ou arquivos de dados. Comparação de código dos módulos reorganizados confirmou lógica de telefone de cliente no modo oficial e telefone autorizado no modo ensaio; DEV mantém modo ensaio fixo. Preservar as correções do hotfix v6.0.10, rotas antigas e atuais, proteção de envio, canhotos e documentos.

## Sequência única de liberação

1. Confirmar backup recuperável de DEV e oficial e ambiente isolado para restauração (preferencialmente local se viável; sem custos de nuvem não autorizados). Backup lógico privado com esquema, dados e papéis conforme documentação Supabase, dependências de Auth e Storage avaliadas separadamente. Não salvar dumps, credenciais, links de ativação, arquivos pessoais ou segredos no Git ou em chat. Não restaurar sobre projetos ativos. Desabilitar integrações externas no ensaio; usar dados sintéticos em testes. Validar restauração com inventário, integridade e testes de referência.
2. Preparar delta SQL específico do oficial com dependências e compatibilidade: revisar as diferenças de tabelas, funções, índices, constraints, RLS/grants, triggers, views e extensões; preservar contas, dados e regras específicas do oficial. Separar alterações aditivas de substituições; não executar DDL destrutivo nem copiar massa DEV. Ensaiar em ambiente isolado, registrar ordem, hashes e rollback. Não considerar o inventário um script executável.
3. Consolidar pendências de segurança em um único teste final: identidade por loja/perfil, revogação de sessão, link usado/expirado, limite de consulta individual, acesso privado a comprovantes, reconexão e aviso documental. Confirmar decisão sobre exposição do seletor público, proteção de senha vazada e endpoint legado. Não implantar endpoint legado experimental na produção.
4. Preparar pacote candidato isolado da produção: configuração explícita de URL e chave pública do projeto oficial, endpoints e integrações corretos, comunicação oficial somente no pacote oficial, versionamento coerente e cache, preservar hotfix e URLs antigas. Conferir chamadas de produção/coletor e compatibilidade RPC. Nunca copiar segredos nem configuração DEV indiscriminadamente. Executar CI e teste de pacote antes da publicação.
5. Obter autorização explícita do responsável para janela de atualização, depois verificar versão implantada, backup e estado do banco imediatamente antes. Aplicar primeiro delta de banco compatível com a versão anterior, depois serviços necessários, depois arquivos estáticos. Não liberar tráfego novo antes da validação. Fazer smoke test com registros autorizados, sem enviar comunicações a clientes de teste. Monitorar falhas de login, acesso, gravação, consultas e cálculos.
6. Reversão: se falhar autorização, integridade, operação essencial ou compatibilidade, suspender publicação e novas gravações conforme necessidade. Restaurar pacote estático anterior a partir do commit validado de produção; restaurar configuração/versão anterior de Edge Functions pelos procedimentos próprios. Preferir delta reversível de banco, validado previamente, preservando gravações ocorridas após lançamento. Restauração integral apenas como último recurso, com aprovação, análise de perda de dados, cópia das alterações posteriores e procedimento isolado verificado; não restaurar automaticamente. Conferir aplicação e dados após rollback.

## Critérios de aceite e bloqueios

- CI anterior aprovado; CI da versão candidata ainda não executado.
- Homologação funcional: 114/114 relatados, não executados independentemente.
- Delta SQL executável e testado: pendente.
- Backup recuperável e ensaio de restauração: pendentes. Nenhuma branch Supabase adicional encontrada no DEV. Não há recurso conectado para baixar backup restaurável diretamente; confirmar disponibilidade no painel.
- Revisão residual de segurança e decisão sobre serviço legado: pendentes.
- Pacote de publicação e plano de reversão testado: pendentes.
- Autorização final de publicação: pendente.

Referências: https://supabase.com/docs/guides/platform/backups ; https://supabase.com/docs/guides/local-development/restoring-downloaded-backup ; https://supabase.com/docs/guides/deployment/going-into-prod . Para plano Free, avaliar exportação lógica via CLI conforme documentação; não pressupor disponibilidade de backup físico baixável. Arquivos Storage e integrações exigem estratégia própria.

Nenhuma mudança de banco, configuração, Edge Function ou repositório oficial executada durante esta revisão.

## Atualização de referência — 10/12/2026

O candidato funcional atual é a publicação DEV 262 (343/343 testes automatizados). A referência de 08/12 acima é histórica e não cobre as funcionalidades posteriores. Consulte [revisão atualizada e barreiras de liberação](liberacao/candidato-2026-12-10.md) para o comparativo de catálogo, segurança e rodada única de aceite. Todos os bloqueios de backup, delta ensaiado, aceite e publicação permanecem vigentes.

## Atualização de preparação — 11/12/2026

O responsável autorizou continuar no DEV e indicou a homologação funcional como pronta na conversa. A confirmação não é evidência individual de cada teste físico, e alterações posteriores exigem regressão dirigida. Publicação oficial não autorizada. Último CI anterior à revisão 39: 358/358, publicação DEV concluída. O monitor individual utiliza comunicação existente e não requer nova Edge Function, com novos testes previstos no CI. Backup restaurável, delta integral ensaiado e pacote oficial separado permanecem bloqueios verificáveis; listagem de branches DEV retorna vazia, não criar recursos cobrados sem autorização. Não confundir aprovação funcional relatada com aprovação de migração.
