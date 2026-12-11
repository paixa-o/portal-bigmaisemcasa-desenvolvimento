# Recuperação de sessão e navegação — DEV

- Colaboradores e Agenda agora são módulos restauráveis, com verificação de autorização após login.
- Coletor independente: sessão por aba (sessionStorage, sem senha), renovação com mesma identidade, prazo de 12h e inatividade de 1h preservados. F5 revalida acesso ao servidor; indisponibilidade temporária permite retomar ao reconectar. IndexedDB e fila offline não alterados. A designação é reaberta apenas se já iniciada e ainda retornada pelo servidor. Não executa abertura automática de tarefas.
- Coletor integrado: restaura designação da mesma sessão, sem alterações de autorização.
- Minhas Entregas independente: sessão de consulta por aba com o prazo original de 590s, período preservado, revalidação remota, saída/expiração limpam armazenamento; retorna à primeira página.
- Pendentes: preservação detalhada de filtros/subabas nos módulos, retomada offline após F5 sem internet (exige reconexão para revalidar), testes reais no navegador. Nenhum SQL ou portal oficial alterado.

## Segunda etapa: filtros de navegação

Salva no registro da sessão por aba, ao recarregar ou ocultar a página, somente valores de navegação autorizados: abas e filtros de Colaboradores; período, categoria, loja e dia da Agenda; seleção rápida, loja, rota, departamento e status de Separação; filtros de loja/tipo/status de Solicitações; datas e loja de Entregas quando disponíveis. Não guarda pesquisas livres, formulários de gravação, dados de pessoas ou resultados. Opções restauradas são conferidas com o catálogo autorizado; o servidor continua responsável pela autorização. A paginação retorna à primeira página. Painel geral de produção, calculadora, fichas internas, seleção de separador e rascunhos não retomam detalhes/estado ainda. F5 offline exige reconexão para revalidar o coletor, preservando a fila local.

## Terceira etapa: F5 offline

A retomada local na mesma aba é limitada à designação previamente iniciada, identidade confirmada online e token ainda válido. Não cria autenticação offline nem abre novas designações. A fila IndexedDB permanece por usuário e a reconciliação revalida o servidor antes de enviar registros. Se a sessão expirar, o cache faltar ou o navegador não suportar armazenamento seguro, aguarda conexão; registros pendentes permanecem. Cache estático do PWA atualizado, incluindo dependências reais dos módulos. F5 normal exige que a versão atualizada tenha sido instalada online; recarga forçada que ignore o service worker pode não funcionar offline. Teste físico no coletor pendente.

## Quarta etapa: telas secundárias

O painel de pedidos recupera filtros de data, loja, status, modalidade e turno; a calculadora integrada recupera apenas os horários e intervalo; Colaboradores recupera os filtros da agenda interna e a referência da ficha aberta, reconsultando a pessoa somente se ainda constar da equipe autorizada e respeitando as permissões da aba. Não persiste conteúdo de fichas, ocorrências, CPF, senha, pesquisas livres, arquivos ou formulários de gravação. O coletor volta à lista quando a designação deixa de estar disponível após sincronização. Formulários não confirmados continuam sem recuperação automática; segurança e evitar gravações duplicadas prevalecem.

## Quinta etapa: contingência e ensaio de recuperação

A retomada do coletor também trata Wi-Fi conectado sem acesso ao servidor, exclusivamente para falhas de comunicação durante restauração de sessão válida previamente confirmada. Negativas de autorização não ativam contingência. A verificação local de prazo também é feita na função que controla operações, sem depender somente de timers. Ensaio automatizado com adaptadores em memória simula gravação offline, reinício do coletor, isolamento de usuários/designações e reconciliação após perda de resposta do servidor. Não utiliza pedidos, tokens ou banco reais; homologação no equipamento físico continua necessária.

## Sexta etapa: atualização segura do PWA

A revisão 38 do coletor mantém a versão ativa até que todas as janelas controladas sejam fechadas. O service worker não usa skipWaiting nem recarrega clientes; o HTML em cache corresponde à versão dos módulos. Uma atualização instalada em espera gera aviso contextual. O operador deve concluir a atividade e confirmar a fila sincronizada antes de fechar e reabrir online. O fechamento não descarta IndexedDB. Nenhuma telemetria de credenciais, dados de pedidos ou usuários. A transição a partir do service worker antigo ainda exige abertura online e verificação física; recarga forçada/limpeza manual de armazenamento não é protegida. Não há promessa de atualização automática em segundo plano.
