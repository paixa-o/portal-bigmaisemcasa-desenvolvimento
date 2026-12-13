# Integração de agenda externa — fase 1

## Implementado em DEV
- Cadastro individual do endereço do organizador, vinculado ao ID do cadastro único.
- Autorização administrativa explícita, e-mail único, vínculo ativo e usuário com permissão de gerenciar eventos.
- Validação de sessão e escopo, auditoria e tabela sem acesso direto por clientes.
- Não existe sincronizador ativo, nem conexão Google, nem importação de eventos nesta fase.

## Próxima fase: conta institucional
Definir conta Google exclusiva receptora. Autorizar somente o calendário institucional por mecanismo seguro no servidor; nunca armazenar tokens em GitHub Pages. Consultar Google Calendar API e configurações de convites conhecidos. Não ler calendários pessoais.
Revalidar a autorização do organizador em cada importação, inclusive usuário ativo, loja vigente e permissão gerenciar_eventos. Conferir o organizador retornado pela API e a presença da conta institucional como convidada; não usar nome de exibição do Google como identidade. Não aceitar convites encaminhados de organizadores não autorizados automaticamente. Se não houver correspondência, não publicar.
Usar identificador da agenda institucional + ID da ocorrência Google, com upsert idempotente e processamento de cancelamentos e alterações. Recorrências e datas de dia inteiro devem respeitar fuso America/Sao_Paulo e término exclusivo do Google. Eventos externos devem ficar separados dos registros manuais, com identificação de origem e filtros de loja e permissão.
Configuração desejada: importação de inclusões, mudanças, cancelamentos e recorrências, somente de remetentes autorizados; descrições e links de reunião opcionais, texto simples e URLs HTTPS validadas, sem lista de convidados ou anexos; frequência pretendida de um minuto, condicionada a limites e testes.
Nenhum evento será compartilhado antes de configurar a conta e homologar o fluxo de autorização, duplicação, cancelamento e escopo.
