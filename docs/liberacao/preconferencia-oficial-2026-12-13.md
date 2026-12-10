# Pré-conferência do pacote oficial — proposta v7.0.0

O roteiro gera cópia temporária a partir da lista de 104 recursos DEV, excluindo os 10 arquivos da demonstração isolada de colaboradores; a gestão real continua no controlador e módulos administrativos. Usa a referência oficial fixada para conferir chave publicável, configuração e rotas antigas. A chave pública não é segredo de serviço. Não copiar tokens, credenciais, dados, SQL, fontes Edge ou ferramentas para o pacote.

O pacote é deliberadamente bloqueado para publicação: CSP adicional bloqueia conexões, formulários e workers; modo de comunicação permanece ensaio. Não executar no endereço oficial nem usar como candidato de homologação operacional. O workflow tem permissão contents: read, não publica Pages e guarda somente manifesto com hashes. Código gerador e lista rastreáveis; sem alteração no repositório oficial.

Sete rotas antigas foram identificadas no catálogo oficial; propõe-se redirecionamento para a central autenticada em vez de reativar código Apps Script legado. A rota motorista.html continua encaminhando para motorista/index.html. Preservar manifest e service worker legado de entregas para instalações anteriores; verificar atualização em aparelho real. A escolha de redirecionar para a entrada, em vez de abrir diretamente módulo específico, precisa de aceite funcional.

Bloqueios de release: funções SQL e Edge oficiais não finalizadas, importação depende de guardas piloto/homologação, relatório contém validação de registro fictício, comunicação em ensaio, comparar hotfixes de produção e homologar links/fluxos, backup e restauração não testados. Não mudar a CSP de ensaio para liberar tráfego até existir candidato final validado. Os novos nomes de endpoints são proposta de contrato, não confirmação de serviços implantados. A configuração oficial não torna o pacote pronto.

Alerta: o repositório oficial sincroniza main para o repositório corporativo automaticamente por workflow e usa force push. Não acionar workflow manual nem modificar main antes de domingo e autorização. Conferir as duas referências, preservar histórico de reversão e revisar risco de sobrescrever commits corporativos antes da janela.

A primeira execução detectou inventário divergente: o checkout auxiliar havia sido feito antes da regressão e o ensaio SQL novo ainda não constava no inventário. A correção registra o SQL e executa os testes antes do checkout auxiliar, sem reduzir a cobertura.

## Regras operacionais da cópia de pré-conferência

A execução 48653600956 aprovou 346 testes e gerou 103 arquivos. A revisão seguinte elimina, exclusivamente da cópia bloqueada, o mapa de etiquetas da massa fictícia. O EAN/PLU cadastrado, o DV e a exigência de KG e sinal de modo real permanecem; leitura direta e seleção diante de ambiguidades preservadas. Não alterar a origem do peso por etiqueta. A RPC de sugestões deve continuar verificando o código bruto no servidor. O precache da cópia inclui os dois CSS compartilhados que faltavam no coletor, sem cache de API.

Os dois fluxos reais de RH chamam portalMontarRelatorioRh, que chama consolidar com historico=true e verifica totais de quantidade, registros e comissão. A cópia bloqueia a via de demonstração, em vez de relaxar validações de registros. Mantém centavos, validação do histórico, escopo e conciliação dos totais.

A revisão de catálogo DEV mostrou que as funções de produção usam dois mecanismos distintos: autorização efetiva (sessão em auth.sessions, operador, loja, perfil, bloqueios e revisão) e guarda de piloto (origem PILOTO_REAL_DEV_V1 e lojas de cada lote). Uma migração oficial deve manter a primeira e substituir a segunda por uma origem explicitamente oficial de lote, registrada exclusivamente pelo servidor, com teste de reenvio idempotente, vínculo pedido/lote/loja e rejeição de pedidos experimentais. Não ativar globalmente o modo real, nem remover filtros por lote até a revisão e o ensaio das RPCs dependentes. A interface ainda exige piloto_real=true e homologacao=true como contrato de compatibilidade; esses campos não são prova de prontidão oficial. O código Edge de DEV não será simplesmente copiado. Nenhum SQL ou serviço foi modificado.

O novo teste executa as regras da cópia em Node com dados sintéticos; não simula a operação em dispositivo ou no Supabase. O pacote continua bloqueado e não publicável.
