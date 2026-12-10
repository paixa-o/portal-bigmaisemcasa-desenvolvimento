# Pré-conferência do pacote oficial — proposta v7.0.0

O roteiro gera cópia temporária a partir da lista de 104 recursos DEV, excluindo os 10 arquivos da demonstração isolada de colaboradores; a gestão real continua no controlador e módulos administrativos. Usa a referência oficial fixada para conferir chave publicável, configuração e rotas antigas. A chave pública não é segredo de serviço. Não copiar tokens, credenciais, dados, SQL, fontes Edge ou ferramentas para o pacote.

O pacote é deliberadamente bloqueado para publicação: CSP adicional bloqueia conexões, formulários e workers; modo de comunicação permanece ensaio. Não executar no endereço oficial nem usar como candidato de homologação operacional. O workflow tem permissão contents: read, não publica Pages e guarda somente manifesto com hashes. Código gerador e lista rastreáveis; sem alteração no repositório oficial.

Sete rotas antigas foram identificadas no catálogo oficial; propõe-se redirecionamento para a central autenticada em vez de reativar código Apps Script legado. A rota motorista.html continua encaminhando para motorista/index.html. Preservar manifest e service worker legado de entregas para instalações anteriores; verificar atualização em aparelho real. A escolha de redirecionar para a entrada, em vez de abrir diretamente módulo específico, precisa de aceite funcional.

Bloqueios de release: funções SQL e Edge oficiais não finalizadas, importação depende de guardas piloto/homologação, relatório contém validação de registro fictício, comunicação em ensaio, comparar hotfixes de produção e homologar links/fluxos, backup e restauração não testados. Não mudar a CSP de ensaio para liberar tráfego até existir candidato final validado. Os novos nomes de endpoints são proposta de contrato, não confirmação de serviços implantados. A configuração oficial não torna o pacote pronto.

Alerta: o repositório oficial sincroniza main para o repositório corporativo automaticamente por workflow e usa force push. Não acionar workflow manual nem modificar main antes de domingo e autorização. Conferir as duas referências, preservar histórico de reversão e revisar risco de sobrescrever commits corporativos antes da janela.

A primeira execução detectou inventário divergente: o checkout auxiliar havia sido feito antes da regressão e o ensaio SQL novo ainda não constava no inventário. A correção registra o SQL e executa os testes antes do checkout auxiliar, sem reduzir a cobertura.
