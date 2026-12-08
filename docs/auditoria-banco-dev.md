# Conferência inicial do banco de desenvolvimento

Data: 08/12/2026. Referência do código: 54e917f725fa7811be382dbb5f6b7093ae12c814. Apenas consultas de metadados do ambiente experimental. Não houve DDL, DML, execução de scripts SQL inventariados nem leitura de registros operacionais.

- 72 migrações registradas no histórico do servidor; 46 arquivos SQL no inventário do repositório. Não existe correspondência automática um a um. A lista original continua sem marcação de aplicação por arquivo.
- 38 tabelas no esquema bigmais_exp, todas com RLS. Uma tabela possui privilégio de SELECT/INSERT/UPDATE/DELETE para anon ou authenticated; anon não tem USAGE no esquema, authenticated tem. Avaliar a política e o objeto específico antes de alterar.
- 103 funções public, 91 SECURITY DEFINER; 3 executáveis por anon e 58 por authenticated. No esquema bigmais_exp, 40 funções, 17 SECURITY DEFINER, uma executável por authenticated. Nenhuma dessas funções privilegiadas sem configuração explícita de search_path. A segurança do conteúdo dessa configuração não foi verificada.
- Advisor: 37 tabelas com RLS sem políticas (informativo), 3 funções privilegiadas anon, 58 authenticated, 1 alerta de proteção de senhas vazadas. Ausência de política pode ser bloqueio intencional. Não conceder acesso direto nem revogar RPCs em massa.

Evidências agregadas e histórico em auditoria-banco-dev.json. Próxima etapa: identificar objetos com grants, conferir funções por assinatura, restrição de escopo e identidade, cruzar migrações por conteúdo e dependência, testar papéis com contas de homologação, conferir Storage e Realtime. Sem conclusão de segurança. Não consultar produção sem necessidade e autorização apropriada.
