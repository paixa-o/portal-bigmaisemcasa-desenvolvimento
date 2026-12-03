## v4.3.53 — Consolidação final e confiabilidade DEV

- Verifica histórico recebido antes de atualizar o painel: IDs únicos, datas reais, campos essenciais, quantidades inteiras e coerência da tarifa histórica com a comissão registrada. Não recalcula valores nem grava correções.
- Invalida a prévia do PDF ao alterar filtros; mantém a prévia ao abrir o e-mail do RH; impede impressão da prévia quando a sessão não é válida ou há operação em curso.
- Revela a página do primeiro campo obrigatório inválido nas listas paginadas, sem ultrapassar 10 itens visíveis.
- Refinamento pontual de foco, espaçamento e estados dos botões; mantém home vermelha uniforme, fundo branco e paleta pastel de maior contraste nas telas internas.
- Inclui regressão incremental na publicação; sem alteração no Apps Script.
- Candidata final DEV; transição para produção exige os arquivos e configurações reais, backup e aceite operacional.

## v4.3.52 — Confirmações essenciais DEV

- Encaminhamento financeiro direto com aviso discreto no menu; mantém confirmação da conclusão financeira irreversível.
- Remove confirmações repetidas ao concluir conferência, reabrir solicitação comum e registrar comunicação fictícia.
- Mantém confirmações de cancelamento, descarte de rascunho, reabertura de estorno, exclusão, fechamento de competência e ações de acesso. Sem alterações no servidor.

## v4.3.51 — Relatórios organizados e impressão direta DEV

- Filtro PDF e prévia juntos, antes do relatório do RH.
- Canhoto abre diretamente a impressão e é limpo após imprimir ou cancelar.
- Preserva paginação, filtros, exportação e validações.

## v4.3.50 — Contraste e identidade visual DEV

- Home com fundo branco e cartões de vermelho sólido da marca; demais telas com paleta pastel mais saturada, textos e bordas de maior contraste. Login com fundo vermelho e azul escuro, mantendo formulário branco.
- Alterações de apresentação limitadas ao CSS de tela; impressão, paginação, validação, API e regras de negócio preservadas.

## v4.3.49 — Menu uniforme, impressão direta e campos obrigatórios DEV

- Menu de cor única em fundo branco; impressão direta e correção de conflito CSS.
- Revisão de campos obrigatórios, opcionais e condicionais.

## v4.3.48 — Finalização visual e padronização geral (DEV)

- Acabamento compartilhado de tela: identidade rosa da marca, cartões pastel azul, verde, amarelo, rosa e lilás, bordas arredondadas, sombras leves e foco visível. Inclui login, home, administração, entregas, solicitações, motorista e cálculo de horas.
- Mantém paginação de 10 registros das listas principais e acrescenta paginação visual às listas de lojas, perfis, redefinições de senha, produtos, devoluções elegíveis, sugestões de entregadores, histórico do motorista, prévias de relatórios e faixas de horas. Remove corte de 50 devoluções elegíveis.
- Todos os dados continuam disponíveis; paginação adicional é local e não limita cálculos, exportações, opções de seleção nativas ou impressão. Sem mudanças no Apps Script ou na segurança.
- 284 testes JavaScript, 13 Python, validação estática e 10 listas verificadas em Chromium com dados sintéticos; não houve conexão com a API real. Publicação e cache incluem os novos recursos.

## v4.3.47 — Estabilidade das consultas e encerramento da homologação (DEV)

- Consultas DEV têm prazo de 20 segundos para resposta completa (incluindo JSON) e aviso de demora após 5 segundos nos quatro painéis principais. O botão é liberado ao terminar ou falhar, sem repetição automática.
- Mantém na tela os dados já confirmados durante uma atualização, com ações de alteração bloqueadas enquanto a consulta estiver em andamento. Na falha de consulta, a política anterior de ocultação e nova tentativa explícita é preservada; não apresenta dados antigos como novos.
- Escritas conservam prazo de 45 segundos, sem reenvio automático e com o tratamento anterior de resultado incerto. Navegação em memória, segurança, PWA e regras operacionais preservadas.
- Remove autofocus declarativo dos diálogos; o foco passa a ser controlado na abertura. 12 novos testes locais incluídos no workflow. Sem mudança no Apps Script; sem garantia de menor latência de rede.

## v4.3.46 — Recuperação da atualização do portal (DEV)

- A atualização PWA não depende exclusivamente do evento controllerchange. Observa o estado do worker solicitado, verifica o controlador e encerra a espera após 12 segundos, oferecendo nova tentativa ou recarga manual.
- Evita recarregar outras abas automaticamente, limpa o temporizador e o observador após cada tentativa e não repete envios de dados.
- Falhas na limpeza de caches antigos não impedem a tentativa de assumir o controle pelo novo worker. Cache versionado renovado; sem mudança na API, permissões, auditoria ou regras operacionais.
- 12 cenários novos em simulação local, incorporados à regressão de publicação. Necessária homologação no navegador real; clientes presos na versão anterior precisam fechar todas as abas/janelas DEV e reabrir após publicação.

## v4.3.45 — Resposta incremental e contatos fictícios (DEV)

- Na criação de entrega, o cliente envia a revisão do histórico visível. Se a revisão ainda corresponder, a API retorna somente o novo lançamento e os metadados atualizados (competências, lojas e entregadores). Caso contrário, retorna a consulta integral. Relatórios e filtros continuam considerando todo o histórico.
- Cadastro de entregadores: cache de autorização por até 60 segundos apenas nas consultas Admin, com validação da sessão em cada requisição; gravações continuam com autorização completa.
- CPF e telefone opcionais reabilitados apenas para marcadores fictícios fixos, sem coleta de contatos reais. Não alteram as consultas individuais de motoristas.
- Pequenos refinamentos visuais de campos e foco do teclado. Preserva as regras de devoluções e estornos, a leitura convencional, a auditoria direta e a paginação local de 10 registros.
- Sem fila persistente, paginação no servidor ou mudança na administração. A projeção e leitura completa continuam no servidor; a resposta incremental diminui o volume transferido, não garante menor latência.

## v4.3.44 — Simplificação operacional e agilidade (DEV)

- Leitura convencional restaurada: API avançada suspensa após duas medições desfavoráveis no ambiente DEV.
- Entregas (consulta e criação) e consultas de solicitações: contexto de autorização reaproveitado por até 60 segundos; sessão continua conferida a cada operação. Alterações de cadastros pelo painel invalidam a geração do cache sob lock. Edição/exclusão, fechamento de competências e gravações de solicitações/estornos continuam com autorização completa.
- Novas entregas: gravação confirmada antes do registro final de auditoria, sem evento pendente e sem releitura do evento. Falhas retornam resultado incerto, sem reenvio automático. Não é transação atômica; uma interrupção entre as gravações pode deixar a entrega sem evento de auditoria.
- Diagnóstico visual indica cache de autorização e auditoria direta; paginação de 10 registros, preparação contínua e navegação em memória preservadas. Atualização explícita consulta o servidor.
- Sem fila persistente, paginação no servidor, resposta incremental ou liberação de CPF/telefone reais. Mantém o manifesto anterior e a URL DEV.

## v4.3.43 — Leituras e gravação em lote (DEV)

- Serviço avançado Sheets: agrupa as abas de autorização e consulta; novo lançamento e auditoria em operação atômica quando o lote está habilitado.
- Ativação somente após comparação real de leitura. Retorno à leitura convencional se o lote falhar; nenhuma repetição automática de gravação incerta.
- Exibe o modo de leitura/gravação no diagnóstico. Mantém as permissões, locks, histórico, paginação, cálculo de comissões e bloqueios de estornos.
- Sem fila persistente, paginação no servidor ou alteração do armazenamento de dados pessoais.

## v4.3.42 — Leituras compartilhadas e diagnóstico global (DEV)

- Padroniza paginação de usuários e entregadores em 10 registros, sem alterar filtros ou totais. Entregas e solicitações já usam 10.
- Exibe tempo interno do servidor nas consultas de administração e entregadores quando disponível, preservando compatibilidade com a API anterior.
- Revisão complementar do Apps Script: leitura compacta de autorização compartilhada; leitura de solicitações, entregas e entregadores em bloco; reaproveita abertura do banco dentro da mesma requisição de administração, sessão e consulta de entregadores. Sem cache entre requisições e sem retirar validações, locks ou auditoria.
- Sem alteração do contrato de gravação. Não implementa paginação no servidor, fila persistente nem cache de permissões. A velocidade real precisa ser medida.

## v4.3.41 — Histórico de entregas com 10 registros por página (DEV)

- Limita o histórico de lançamentos a 10 registros por página e mostra a faixa visível e o total.
- Mantém filtros, ordenação, indicadores, relatórios e exportações sobre o conjunto completo; navegação local sem novas consultas à API.
- Preserva o servidor da revisão 4.3.40; esta revisão não promete reduzir o tempo de processamento do Apps Script.

## v4.3.40 — Preparação contínua de entregas e leitura otimizada (DEV)

- Prepara o próximo lançamento enquanto o anterior aguarda o servidor, sem permitir novo envio até confirmação.
- Preserva data, loja, seleção e quantidade do rascunho após resposta autorizada; se a operação for incerta ou recusada, não reenvia automaticamente e limpa a tela.
- Não persiste rascunhos, não altera o cálculo de comissões e mantém edição, exclusão, relatórios e fechamento serializados.
- Revisão complementar do Apps Script: leitura em bloco por aba de autorização, leitura conjunta do ID/status de auditoria, tempos detalhados por aba; sem cache de permissões. Latência real a medir.
- CPF e telefone permanecem desabilitados no DEV. Fila persistente e recuperação idempotente são etapa futura, não inclusas nesta versão.

## v4.3.39 — Agilidade e proteção de devoluções (DEV)

- Reutilização de seletores e do histórico filtrado, indicadores sem agrupamentos desnecessários, sincronização RH independente da paginação.
- Proteção local de devoluções vinculadas a estornos ativos; validação transacional no Apps Script ainda pendente.
- CPF e telefone visíveis e desabilitados conforme contrato DEV; explicações das ações de acesso protegido. Refinamento visual leve.
- Sem mudança de API, permissões, autenticação ou canhotos. Latência real e segurança de ponta a ponta ainda não homologadas.

## v4.3.38 — Ajustes de cadastro e impressão DEV

- Login com ações distintas; mínimo de seis caracteres apenas mediante opção DEV no servidor.
- Lojas vinculadas por caixas de seleção e controles de perfil destacados.
- Cadastro de entregador aberto pelo cabeçalho; grade consistente e busca de estorno organizada.
- Menu de ações com cantos arredondados e espaçamento. Canhoto A4 com duas metades de 138 mm da área imprimível.

## v4.3.37 — Janelas administrativas e hierarquia de ações (DEV)

- Novo e editar usuário, loja e perfil em diálogo nativo, com grade baseada no CSS administrativo original, cancelamento e retorno de erro no próprio formulário.
- Código temporário em diálogo, limpo ao fechar/ocultar/expirar; preserva as permissões existentes.
- Cores por ação no menu de solicitações, grade de motivo/observação do estorno e espaçamento das mensagens no aplicativo dos motoristas.
- Preserva as mudanças da v4.3.36: RH inline e consulta de motoristas fictícios por nome/chapa (depende da API opt-in).
- Nenhuma nova rota ou campo pessoal liberado. Equivalência completa e latência real seguem pendentes.

## v4.3.36 — Consulta simulada de motoristas e relatório mensal visível (DEV)

- Competência e loja diretamente no painel, prévia de e-mail separada e cores por ação.
- Consulta simulada por nome e chapa, exclusivamente com registros fictícios e propriedade opt-in.
- Controles do cadastro de entregadores compactados.

## v4.3.35 — Revisão de equivalência operacional (DEV)

- Regras CSS originais reaproveitadas, resumo de itens compacto, ordenação original e atalhos de canhoto/e-mail.
- Máscaras de quantidade por unidade e moeda, atalhos de teclado, dados fiscais e coleta reorganizados.
- Cadastro administrativo e de entregadores mais compacto; seleção de devolução elegível para estorno.
- Candidato de revisão, sem mudança de API. Campos reais e equivalência completa ainda pendentes.

## v4.3.34 — Navegação e recuperação visual (DEV)

- Módulos reutilizados em memória no menu inicial, com validação periódica da sessão, sem persistir registros.
- Painel integrado de entregas, cadastro administrativo sob demanda e relatório PDF com filtros próprios.
- Compra inteira desmarcada, coleta horizontal e administração compacta.
- Sem alteração da API. Primeira consulta e equivalência integral pendentes de validação.

## v4.3.33 — Agilidade operacional (DEV)

- Retirada das confirmações de salvamento rotineiro. Respostas de gravação de solicitações e lançamentos incluem projeção autorizada dos registros já lidos, evitando nova consulta quando disponível.
- Atualização em lugar, menu original de três pontos e colunas na ordem original.
- Medição separada do servidor; abertura de planilha reaproveitada somente na requisição. Revisões SHA-256 compatíveis.
- Mínimo provisório de 12 caracteres somente DEV; credenciais existentes e PBKDF2 preservados.
- Pendências: medir API implantada; equivalência visual integral; arquitetura e política de produção.

# v4.3.32 — Ajustes de interface solicitados

- Atualizar solicitações mantém o painel, filtros e página enquanto aguarda o servidor. Em caso de erro ou perda de sessão, limpa os dados.
- Produtos abaixo dos dados da solicitação, mantendo modal.
- Entregas: lançamento inline com seletor por nome/chapa e função, edição em diálogo, retorno à busca após gravação confirmada. Cadastro de entregadores também em diálogo.
- Sem alteração da API ou do banco.

# v4.3.31 — Consolidação DEV (base v4.3.29)

- Incorpora v4.3.30 sem instalação intermediária.
- Até 20 produtos, canhotos com pares de vias numerados, motivo/observação controlados e atalho de valor integral.
- Fechamento global de competência fictícia, com revisão e auditoria, sem reabertura pela interface.
- Conferência consolidada do servidor e documentação de homologação.

# v4.3.30 — 10.14D1: confirmação de comunicações DEV

- Registro manual de simulação de WhatsApp/e-mail financeiro com auditoria e revisão. Não envia nem altera WhatsAppEnviado.
- Alteração de conteúdo ou status invalida as confirmações anteriores; histórico na auditoria.

# v4.3.29 — 10.14C3B: fila de redefinição DEV

- Pedido no login sem senha ou código; resposta genérica e limites no servidor.
- Consulta e encerramento exclusivos de Admin, emissão de código separada.
- Testes de interface da fila na publicação automática.

# v4.3.28 — 10.14C3A: Administração, seletores e instalação DEV

- Indicadores, filtros e paginação de 20 usuários e entregadores.
- Seletor de lançamentos por função/nome/chapa, limitado à loja autorizada.
- Link copiável do aplicativo e fluxo de instalação PWA, sem persistir sessão.
- Fila de redefinição de senha permanece pendente; emissão individual pelo Admin preservada.
- Testes de cadastros incorporados ao fluxo de publicação.

# v4.3.27 — 10.14C2: canhotos DEV em duas vias

- Modelo original recuperado com vias empresa/loja ou motorista e cliente, compra inteira ou itens, conferência, assinaturas e avisos DEV.
- Impressão A4 local, EAN histórico quando disponível; limpeza de prévia e validação de sessão antes de imprimir.
- Testes do canhoto incorporados à publicação.

# v4.3.26 — 10.14C1: relatório mensal RH DEV

- Recuperação de competência e loja, XLSX local com `Resumo_RH` e `Detalhamento_Diario`, prévia de e-mail sem envio.
- Tarifas históricas preservadas, CPF vazio, quantidades por função e aviso DEV. Autor e observação projetados pela API autorizada.
- Novo teste de regressão na publicação.

# v4.3.25 — 10.14B2: menus e janelas operacionais

- Central de Solicitações com menu de ações expansível por registro e janelas modais para edição, conferência, detalhes, cancelamento, estorno e comunicação.
- Mantidos contratos, bloqueios DEV, limpeza de dados ao ocultar a página, permissões e comprovante imprimível.

# v4.3.24 — 10.14B: recuperação da identidade visual original

- Cabeçalhos, cartões, filtros, tabelas e ações com o padrão original; histórico dos motoristas em cartões.
- Preservados os IDs, campos, bloqueios e contratos DEV; sem alteração da API.
- Aprovação visual pelo usuário pendente; não reativa formulários legados, dados reais ou comunicações externas.

# v4.3.23 — 10.14A2

- Fluxo financeiro fictício com congelamento após encaminhamento e bloqueio de reabertura de estorno concluído. Ações de edição/status projetadas pelo servidor.
- Prévia de WhatsApp coerente com coleta ou entrega em loja; e-mail financeiro distingue rascunho, revisão, conclusão e cancelamento. Sem envios ou pagamentos reais.

# v4.3.22 — 10.14A1

- Recuperação funcional: fluxo de entrega em loja ou coleta fictícia, observações predefinidas e identidade de teste visível.
- Compatibilidade com registros e chaves de criação anteriores; API DEV deve ser atualizada para liberar os cenários.
- Nenhum dado real, envio externo ou pagamento.

# v4.3.21 — 10.13C

- Regressão DEV automática antes da publicação; conferência de lista e conteúdo do artefato; roteiro de separação de origens e revisão de acessos.
- Sem alterações na API, no layout ou nas permissões. A separação real depende da configuração externa.

# v4.3.20 — 10.13B

- Manutenção de sessões e códigos expirados exclusivamente no Apps Script DEV; prévia, retenção provisória de 30 dias, limpeza limitada e auditoria.
- Nenhuma mudança de interface, autorização, contrato de operações ou lista de publicação.

# v4.3.19 — 10.13A

- Criação DEV/TRC com chave idempotente validada pelo servidor; repetição única em caso de falha.
- Publicação por lista explícita e desativação das entradas legadas de devolução e estorno.
- Preserva P3 e não habilita dados ou comunicações reais.

# v4.3.18 — Desempenho P3 (DEV)

- Consulta de sessão em blocos; mesmo lock e validações atualizadas a cada requisição.
- Consultas puramente de leitura não executam flush; gravações preservam o procedimento anterior.
- Sem alteração do contrato, filtros, dados fictícios ou rotas existentes.

# v4.3.17 — Recuperação dos formulários DEV (10.12C)

- Atalhos separados para DEV/TRC, controle da solicitação, tabela de produtos, atalhos de teclado, limpeza do rascunho e prévia financeira local.
- Bloqueio de produto de pesquisa anterior após alteração do código ou tipo; ações vinculadas à sessão que carregou a lista.
- Sem alteração de API ou liberação de dados reais.

# v4.3.16 — Recuperação da central de Solicitações (10.12B)

- Indicadores por status, filtro por loja, busca por protocolo/pedido, paginação de dez registros e detalhes locais.
- Sem novas rotas, sem dados reais ou envio externo; preserva as operações DEV.

# v4.3.15 — Identidade visual DEV (10.12A)

- Camada visual comum nos cinco painéis seguros; cabeçalho, tabelas, controles e estados responsivos.
- Cartões de resumo no aplicativo e acesso individual pelo login.
- CSP, rotas, sessões, regras financeiras e bloqueios legados preservados.
- Produção e envios reais continuam bloqueados.

## v4.3.14 — 10.10E

- Acesso individual DEV de motoristas/ajudantes por chapa, código de uso único e senha própria.
- Consulta exclusiva de lançamentos próprios, sessão em memória, revogação por Admin e inativação.
- Nenhuma comunicação ou pagamento; armazenamento de credenciais DEV nas propriedades do script.

## v4.3.13 — 10.10D3

- Histórico DEV com filtros, paginação, totalizadores por função, relatório geral/individual e impressão local.
- Usa somente os lançamentos já autorizados pelo servidor; sem nova rota, gravação ou envio.

## v4.3.12 — 10.10D2

- Lançamentos fictícios por loja, cálculo de comissão no servidor, edição/exclusão Admin com revisão e auditoria.
- Operador apenas lança para entregador já vinculado por lançamento válido da loja. Sem pagamentos ou consulta mobile.

## v4.3.11 — 10.10D1

- Cadastro DEV de entregadores, exclusivo de Admin, com revisão de edição, tarifa validada e auditoria.
- Sem CPF/telefone, lançamentos, relatórios ou aplicativo de motoristas.
- P2 e isolamento do transporte preservados.

# Histórico de alterações

Histórico reconstruído a partir dos pacotes de refatoração, não de uma auditoria de todos os commits do GitHub.

## v4.3.10 — Prévia de comunicações DEV

- Modelos locais de WhatsApp para DEV/TRC/EST e e-mail financeiro para EST; cópia manual com aviso de simulação.
- Sem envio, destinatários, alteração de status de comunicação ou chamadas adicionais à API.

## v4.3.9 — Estornos fictícios DEV

- Estornos vinculados a devoluções concluídas, revisão, auditoria e status financeiro simulado.
- Comprovante de teste local; sem comunicação externa.

## v4.3.8 — Solicitações DEV (10.10C2)

- Edição, conferência, conclusão, cancelamento e reabertura de DEV/TRC fictícias.
- Controle de alterações concorrentes por impressão digital do registro; validação de catálogo e auditoria no servidor.
- Estornos e comunicações externas continuam bloqueados.

## v4.3.7 — Solicitações DEV (10.10C1)

- Consulta por loja e criação de DEV/TRC fictícias, entrega em loja, compra inteira ou até cinco itens.
- Busca exata por SKU/EAN; cliente fictício definido no servidor; sem comunicações externas.
- Estorno, edição, mudança de status e demais módulos ainda bloqueados.

## v4.3.6 — Otimização inicial de desempenho (DEV)

- Administração consulta diretamente o servidor em uma requisição, sem cache de autorização.
- Tempos de consulta e gravação visíveis na página.
- Segurança e módulos bloqueados preservados.

## v4.3.5 — Administração de cadastros fictícios (DEV)

- Criação e edição de contas dev.teste.*, perfis DEV Teste e lojas fictícias. Exclusão de perfil e loja sem vínculos.
- Rotas operacionais seguem bloqueadas.

## v4.3.4 — Administração DEV inicial (10.10B1)
- Consulta administrativa de contas fictícias, perfis e lojas; emissão de códigos temporários.
- Tela sem cache de dados ou armazenamento de códigos, com autorização no servidor.
- Demais gravações e módulos permanecem bloqueados.

## v4.3.3 — Autenticação DEV (10.10A)
- Login, definição de senha por código, consulta de sessão e logout com transporte exclusivo para a API DEV.
- Token somente em sessionStorage; home confirma a sessão no servidor.
- Módulos operacionais e transporte legado ainda bloqueados.
- Implantação DEV precisa ser atualizada e habilitada separadamente.

## v4.3.2 — Isolamento DEV (etapa 10.9)
- Onze chaves de armazenamento recebem prefixo exclusivo `bigmais-dev:` sem importar ou apagar dados antigos.
- URL antiga e usuários predefinidos de produção removidos da configuração DEV.
- Login e transporte de API bloqueados até a integração segura; CSP impede conexões de dados nas páginas DEV.
- Cache DEV versionado; produção permanece fora desta alteração.

## v4.3.1 — Documentação e qualidade (proposta)
- Documentação técnica e guias de manutenção.
- Validação estática automatizada antes de publicar.
- Publicação por workflow único, com artefato de arquivos públicos e versionamento automático preservado.

## v4.3.0
- Service Worker principal compartilhado, migração do PWA motorista, aviso de atualização e cache seletivo.

## v4.2.1
- Separação dos scripts de entregas e solicitações por responsabilidade.

## v4.2.0
- Funções globais de autenticação, sessão, permissões, API, PWA, máscaras, validação e formatação.

## v4.1.1
- Reorganização de recursos globais, scripts do login e da home; configuração de sincronização do VS Code.

## v4.1.0
- Distribuição dos estilos globais e específicos em CSS individuais.

## v4.0.5
- Consolidação dos arquivos duplicados do painel de solicitações.

## v4.0.4
- Correções técnicas do cache, manifesto e versionamento; isolamento da sincronização de desenvolvimento.

## v4.0.3
- Base original da refatoração.
