# Roteiro de homologação integrada e aceite

Ambiente DEV exclusivamente. Referência inicial: 3d660529ce1e0ba0adb7cafa9a4868d07d11ccce. Não executar sobre dados reais. Não promover automaticamente para produção.

## Critérios de aceite

Cada cenário deve registrar commit, data, ambiente, responsável, resultado observado e evidência sem credenciais ou dados pessoais. Qualquer falha de autorização, integridade financeira, perda de dados, cálculo ou recuperação impede a liberação. Testes unitários e simulações SQL não substituem execução funcional. A matriz de 19 cenários abaixo registra o andamento do aceite; os resultados funcionais são relatados pelo responsável e não equivalem a certificação integral. Os resultados negativos preliminares constam em [homologacao-seguranca-dev.md](homologacao-seguranca-dev.md).

| ID | Área | Resultado esperado | Pré-requisito | Situação |
|---|---|---|---|---|
| H01 | Autenticação | Primeiro acesso e recuperação com conta de teste; link usado ou expirado é rejeitado | Conta de teste e acesso ao navegador | parcialmente aprovado |
| H02 | Sessão | Renovação, expiração, saída e revogação sem perda indevida de edição | Sessões de teste | pendente |
| H03 | Permissões | Usuários de duas lojas consultam somente o escopo permitido; administrador conforme perfil | Duas contas e registros sintéticos | parcialmente aprovado |
| H04 | Permissões | Usuário inativo e perfil sem ação não executam RPC protegida | Contas de teste | parcialmente aprovado |
| H05 | Administração | Cadastrar, editar, inativar e reativar funcionário sem reativar acesso indevidamente; extras preservados | Cadastro sintético | parcialmente aprovado |
| H06 | Solicitações | Devolução, troca, recolhimento, conversão e cancelamento; filtros e concorrência | Pedidos sintéticos | aprovado pelo responsável |
| H07 | Financeiro | Estorno pendente editável, vínculo financeiro preservado, comprovante privado; finalizados bloqueados conforme regras | Solicitações sintéticas | aprovado pelo responsável |
| H08 | Documentos | Canhoto duas vias, paginação e impressão sem cortes; comprovante com aviso documental | Navegador e impressão/PDF | parcialmente aprovado |
| H09 | Entregas | Lançamento e edição, tarifa histórica, totais, competência fechada, relatórios RH | Entregas sintéticas | aprovado pelo responsável |
| H10 | Motoristas | URL antiga e atual; chapa válida, inválida, sessão expirada e limitação de tentativas | Entregador de teste | parcialmente aprovado |
| H11 | Horas | Comparar cálculo integrado e independente, virada de dia e pausas | Casos de referência aprovados | aprovado pelo responsável |
| H12 | Produção | Importação, separação por departamento, designação, mapas e relatório do separado/designado | Pedidos de homologação | aprovado pelo responsável |
| H13 | Coletor | Operação offline, fila, sincronização, conflito, pesáveis e etiquetas | Dispositivo e dados de teste | aprovado pelo responsável |
| H14 | Realtime | Duas sessões, canal próprio, reconexão e edição protegida | Dois navegadores/contas de teste | parcialmente aprovado |
| H15 | Visual | Celular e desktop, menus, diálogos, impressão e atualização de cache | Navegadores e dispositivo móvel | parcialmente aprovado |
| H16 | Storage | Download autorizado e não autorizado, escopo, expiração e arquivo inválido | PDF sintético e duas contas | parcialmente aprovado |
| H17 | Segurança | Revisão de SECURITY DEFINER, autorização efetiva, privacidade do seletor público e alerta de senha vazada | Revisão técnica e decisão do responsável | pendente |
| H18 | Recuperação | Backup restaurável e compatibilidade do banco em ambiente isolado, sem dados reais | Ambiente isolado e backup autorizado | pendente |
| H19 | Publicação | Pacote DEV, testes CI e evidência de homologação vinculada ao commit | Execução GitHub Actions aprovada e aceite | pendente |

## Encerramento

Revisar as pendências de reconstrução SQL, proteção de senha vazada, acesso público individual e funções privilegiadas. Obter aprovação do responsável técnico antes de publicar oficialmente; registrar versão e plano de reversão distinto para site e banco. Preservar links existentes. Não usar credenciais de produção nos testes.

### Complemento da auditoria

A inspeção das sete Edge Functions está registrada; o endpoint legado permanece ativo e requer decisão de retirada ou restrição. Três testes negativos adicionais de resolução de login e oito verificações de grants de serviço foram aprovados. Nenhum cenário funcional de aceite integral foi encerrado por esses testes. Consultar [revisão de segurança](revisao-edge-seguranca-dev.md).

### Evidência adicional de isolamento

[Homologação de escopo DEV](homologacao-escopo-dev.md): 42 cenários da regra auxiliar aprovados e metadados administrativos simulados sem concessão de acesso. O cenário H03 permanece pendente de contas e registros sintéticos. A revisão do legado tem evidência de logs de 24 horas, mas ainda depende de confirmação de integrações externas.

### Preparação da rodada prática

Consultar [preparação e autorização](preparacao-homologacao-pratica.md). Massa original confirmada, quatro testes negativos de RPC aprovados; nenhuma conta ou sessão real usada. Os cenários de aceite permanecem pendentes até execução autenticada.

### Rodada 1 — administração

Dez verificações aprovadas pelo responsável. H05 parcialmente validado (abertura, não gravação) e H15 parcialmente validado (interface administrativa). Problema visual de estornos relatado posteriormente; correção publicada e reteste visual parcial registrado abaixo. Consultar [rodada 1](homologacao-rodada1.md).

### Reteste visual — seletor de devolução do estorno

Data: 08/12/2026. Ambiente DEV. Referência da correção: 68acdc5946c35b2095361d5342cfabe92dee002e, workflow de validação/publicação concluído com sucesso. Evidência: captura de tela enviada pelo responsável na conversa de homologação. Na janela “Novo Estorno — selecionar devolução”, campos, tabela, paginação e rodapé apresentam alinhamento e separação adequados; nenhuma sobreposição visível. Resultado: aprovado visualmente no cenário exibido (H15 parcial). A captura não comprova rolagem, interação, gravação, outras janelas ou responsividade móvel; H07 e H15 continuam pendentes de aceite integral. A imagem não foi anexada ao repositório por conter informações operacionais.

### Rodada 2 — cadastros e acessos

Iniciar com um funcionário de homologação na loja 8, usando exclusivamente identificadores fictícios autorizados e disponíveis no DEV. Conferir cadastro sem acesso administrativo, vínculo de loja, situação ativa, criação de acesso, perfil restrito e primeiro acesso. Após validar o fluxo, repetir para loja 9, motorista e separador. Conferir posteriormente edição, inativação, reativação, revogação e isolamento entre lojas (H01, H03, H04, H05). Não utilizar CPF de terceiros, credenciais reais nem enviar senhas ou links de ativação à conversa. Nenhuma conta criada nesta intervenção.

### Resultado da rodada 2 — cadastros e acessos

Data: 08/12/2026. Ambiente informado: DEV. Referência documental anterior: f06fe99c76bc7f68a9f31ce401fc093275358ed6. Commit efetivamente executado no navegador não informado. Evidência: checklist preenchido pelo responsável técnico, 14/14 aprovados, sem observações; não houve execução independente pelo assistente.

| Verificação | Resultado relatado |
|---|---|
| Cadastrar funcionário | Aprovado |
| Configurar perfil e loja | Aprovado |
| Salvar o cadastro | Aprovado |
| Concluir primeiro acesso | Aprovado |
| Entrar com a nova conta | Aprovado |
| Verificar módulos autorizados | Aprovado |
| Verificar bloqueio dos módulos não autorizados | Aprovado |
| Verificar restrição por loja | Aprovado |
| Alterar permissões e conferir sua aplicação | Aprovado |
| Inativar funcionário | Aprovado |
| Verificar bloqueio de acesso | Aprovado |
| Reativar funcionário | Aprovado |
| Testar recuperação de senha | Aprovado |
| Conferir preservação das permissões | Aprovado |

H01: primeiro acesso e recuperação aprovados; rejeição de links usados/expirados não explicitada. H03: restrição por loja e módulos aprovada; matriz de duas lojas e contas efetivamente utilizadas não discriminadas. H04: bloqueio por inativação e por permissões aprovado na interface; chamadas RPC autenticadas não explicitadas. H05: cadastro, gravação, alteração de permissões, inativação e reativação aprovados; edição de dados funcionais, preservação de extras e distinção entre reativação funcional e acesso ainda não explicitadas. Registrar esses quatro cenários como parcialmente aprovados, sem encerramento integral. H02, H14 e demais cenários mantêm suas pendências.

### Rodada 3 — solicitações, estornos e documentos

Executar H06, H07, H08 e verificações pertinentes de H14/H16 exclusivamente com registros sintéticos no DEV. Testar devolução, troca, recolhimento, conversão, cancelamento, filtros, edição de estorno pendente, bloqueios após finalização, vínculo financeiro, privacidade de comprovantes e impressão de canhoto em duas vias. Usar duas sessões para verificar concorrência e escopo; não efetuar pagamentos nem utilizar dados reais. Registrar resultados e limitações por cenário.

### Resultado da rodada 3 — solicitações, estornos e documentos

Data: 08/12/2026. Ambiente informado: DEV. Referência documental anterior: c3b1062d559e6fb1290851f6de528e6d8fd3aea2 (workflow DEV aprovado). Commit efetivamente executado no navegador não informado. Evidência: checklist do responsável técnico, 27/27 aprovados, sem observações; não executado independentemente pelo assistente. Acumulado das rodadas 1–3: 51/51 itens aprovados, além do reteste visual registrado separadamente.

| Área | Verificação | Resultado relatado |
|---|---|---|
| Solicitações | Cadastrar devolução | Aprovado |
| Solicitações | Cadastrar troca | Aprovado |
| Solicitações | Cadastrar recolhimento | Aprovado |
| Solicitações | Editar solicitação pendente | Aprovado |
| Solicitações | Converter solicitação elegível | Aprovado |
| Solicitações | Cancelar solicitação | Aprovado |
| Solicitações | Filtrar loja, situação e período | Aprovado |
| Solicitações | Preservar filtros após abertura | Aprovado |
| Solicitações | Restringir acesso por loja | Aprovado |
| Estornos | Selecionar devolução elegível | Aprovado |
| Estornos | Cadastrar estorno | Aprovado |
| Estornos | Conferir valores financeiros | Aprovado |
| Estornos | Editar estorno pendente | Aprovado |
| Estornos | Finalizar estorno de demonstração | Aprovado |
| Estornos | Bloquear edição após finalização | Aprovado |
| Estornos | Verificar vínculo devolução-estorno | Aprovado |
| Estornos | Verificar pedido não pago | Aprovado |
| Documentos e comprovantes | Anexar comprovante fictício | Aprovado |
| Documentos e comprovantes | Visualizar e baixar comprovante | Aprovado |
| Documentos e comprovantes | Bloquear comprovantes para usuários não autorizados | Aprovado |
| Documentos e comprovantes | Gerar canhoto | Aprovado |
| Documentos e comprovantes | Conferir divisão 50% por via | Aprovado |
| Documentos e comprovantes | Conferir impressão e paginação | Aprovado |
| Interface e sincronização | Verificar janelas, rodapés e botões | Aprovado |
| Interface e sincronização | Conferir apresentação móvel | Aprovado |
| Interface e sincronização | Atualizar registros em duas sessões | Aprovado |
| Interface e sincronização | Proteger contra alterações simultâneas conflitantes | Aprovado |

H06 e H07: aprovados nos cenários funcionais relatados, incluindo concorrência, valores, edição pendente, bloqueio final e acesso a comprovantes. H08: canhoto e impressão aprovados; aviso documental do comprovante não explicitado. H14: duas sessões e proteção contra conflitos aprovadas; canal próprio e reconexão não explicitados. H15: verificações visuais administrativas e operacionais aprovadas nos módulos testados; demais módulos e cache permanecem pendentes. H16: upload fictício e leitura autorizada/não autorizada aprovados; expiração, arquivo inválido e matriz de escopo não discriminados. H03 recebe evidência adicional de restrição por loja, sem detalhamento da matriz de contas. H08, H14, H15 e H16 permanecem parcialmente aprovados. Não confundir aprovação funcional relatada com certificação de segurança ou aceite integral do portal.

### Rodada 4 — entregas e horas

Executar H09, H10 e H11 em DEV, com motoristas e lançamentos fictícios. Conferir criação/edição, tarifas e histórico, totais, filtros, fechamento de competência e relatório RH; comparar URL histórica e atual da consulta individual, autenticação por chapa e isolamento; verificar calculadoras de horas com casos de referência para jornada, pausas, virada de dia e consistência entre interfaces. Não alterar competência ou folha real. Registrar resultados por cenário e deixar testes não executados pendentes.

### Resultado da rodada 4 — entregas e horas

Data: 08/12/2026. Ambiente informado: DEV. Referência documental anterior: 78eb5d3d73d1f945a87ea2aa6cd3e855297e77c6 (workflow DEV aprovado). O commit efetivamente executado no navegador não foi informado. Evidência: confirmação agregada do responsável técnico de aprovação de todos os 28 itens do checklist da quarta rodada, sem observações; não houve execução independente pelo assistente.

| Área | Itens aprovados | Total |
|---|---:|---:|
| Administração de entregas | 8 | 8 |
| Competências e relatórios | 5 | 5 |
| Consulta individual do motorista | 8 | 8 |
| Cálculo de horas | 7 | 7 |
| Total | 28 | 28 |

Escopo relatado: cadastro, edição e exclusão de entrega de teste; tarifas atuais e históricas; valores, filtros e escopo de loja; fechamento e bloqueio de competência, relatório RH; endereços antigo e atual de DEV, chapa correta/incorreta, alteração de período, isolamento individual e visual móvel; cálculos de referência 08:00–17:00 sem pausa (9h), com pausa de 1h (8h), 22:00–06:00 (8h), 08:15–17:40 com pausa de 1h (8h25), equivalência entre calculadoras e interface. H09 e H11 aprovados nos cenários relatados. H10 parcialmente aprovado: expiração de sessão e limitação de tentativas não constavam expressamente no checklist. H15 recebe evidências adicionais de interface móvel, sem encerrar aceite visual integral. Acumulado das quatro rodadas: 79/79 itens relatados como aprovados; reteste visual de estornos registrado separadamente.

### Rodada 5 — produção e coletor

Executar H12 e H13 em DEV com massa sintética e contas de homologação. Conferir importação CSV válida, rejeição de arquivo inválido, reimportação sem duplicação indevida, lojas, departamentos, quantidades e unidades; separar vários pedidos por departamento, designar diferentes separadores ao mesmo pedido, acompanhar progresso e relatório do separado/designado; gerar e conferir os três modelos de mapas de produção, impressão e totais; validar coletor por conta autorizada, itens unitários e pesáveis, etiquetas, fila offline, reconexão, sincronização sem duplicação, tratamento de conflitos e isolamento por loja/perfil. Não operar pedidos reais ou publicar em produção. Registrar divergências por cenário; deixar pendente o que não foi executado.

### Resultado da rodada 5 — produção e coletor

Data: 08/12/2026. Ambiente informado: DEV. Referência documental anterior: 51c74ec4b20f1d3a585bc94ef283aaf3b3c501f3 (workflow DEV concluído com sucesso). Commit efetivamente executado no navegador não informado. Evidência: checklist preenchido pelo responsável técnico, 35/35 aprovados, sem observações; não houve execução independente pelo assistente. Acumulado das cinco rodadas: 114/114 itens relatados como aprovados, além do reteste visual de estornos registrado separadamente.

| Área | Verificação | Resultado relatado |
|---|---|---|
| Importação de pedidos | Importar CSV válido | Aprovado |
| Importação de pedidos | Rejeitar arquivos inválidos | Aprovado |
| Importação de pedidos | Reimportar sem duplicidades indevidas | Aprovado |
| Importação de pedidos | Conferir produtos e departamentos | Aprovado |
| Importação de pedidos | Conferir quantidades, unidades e lojas | Aprovado |
| Importação de pedidos | Conferir histórico de importações | Aprovado |
| Gestão da produção | Visualizar pedidos no painel | Aprovado |
| Gestão da produção | Filtrar por loja e departamento | Aprovado |
| Gestão da produção | Designar produtos de várias compras ao mesmo separador | Aprovado |
| Gestão da produção | Designar departamentos da mesma compra a diferentes separadores | Aprovado |
| Gestão da produção | Alterar designação | Aprovado |
| Gestão da produção | Acompanhar progresso | Aprovado |
| Gestão da produção | Conferir quantidades pendentes e concluídas | Aprovado |
| Gestão da produção | Conferir relatório de produtos separados e designados | Aprovado |
| Mapas de produção | Gerar primeiro modelo | Aprovado |
| Mapas de produção | Gerar segundo modelo | Aprovado |
| Mapas de produção | Gerar terceiro modelo | Aprovado |
| Mapas de produção | Conferir produtos, quantidades e totais | Aprovado |
| Mapas de produção | Conferir organização visual e impressão | Aprovado |
| Coletor de separação | Entrar com conta autorizada | Aprovado |
| Coletor de separação | Visualizar designações | Aprovado |
| Coletor de separação | Separar unitários | Aprovado |
| Coletor de separação | Separar pesáveis | Aprovado |
| Coletor de separação | Registrar separação parcial | Aprovado |
| Coletor de separação | Concluir separação | Aprovado |
| Coletor de separação | Gerar e conferir etiquetas | Aprovado |
| Coletor de separação | Conferir atualização do painel administrativo | Aprovado |
| Sincronização e segurança | Operar offline | Aprovado |
| Sincronização e segurança | Preservar registros pendentes | Aprovado |
| Sincronização e segurança | Reconectar e sincronizar | Aprovado |
| Sincronização e segurança | Evitar duplicidades na sincronização | Aprovado |
| Sincronização e segurança | Tratar alterações conflitantes | Aprovado |
| Sincronização e segurança | Conferir restrições de loja e permissões | Aprovado |
| Sincronização e segurança | Conferir interface móvel | Aprovado |
| Sincronização e segurança | Conferir interface desktop | Aprovado |

H12 e H13 aprovados nos cenários relatados. H03 recebe evidência adicional de escopo, H14 de reconexão/sincronização do coletor (canal próprio e reconexão de outros módulos não explicitados), H15 de visual e impressão nos módulos de produção; esses cenários permanecem parcialmente aprovados. Aprovação funcional não equivale à certificação integral de segurança nem à recuperação comprovada.

### Rodada 6 — segurança residual e recuperação

Consolidar os itens ainda não explicitamente cobertos em H01–H05, H08, H10 e H14–H17: links usados/expirados, renovação/expiração/revogação de sessões, matriz de escopo entre lojas, autorização efetiva de RPC por identidades restritas/inativas, edição cadastral e preservação de extras, distinção entre reativação funcional e acesso, aviso documental, limite de tentativas da consulta individual, canal próprio e reconexão, atualização de cache, escopo/expiração/arquivo inválido de comprovantes. Revisar exposição do seletor público, proteção de senha vazada e dependências externas da Edge Function legada. Executar apenas no DEV com contas e dados sintéticos; não registrar credenciais ou dados pessoais. H18 exige backup restaurável autorizado e ambiente isolado conforme [plano de recuperação](plano-recuperacao-dev.md), sem restauração sobre projetos ativos, sem custos novos sem autorização. Inventário estrutural não substitui backup. H19 e publicação oficial permanecem pendentes de aceite e plano de reversão.

### Rodada 6 — revisão complementar de autorização

Data: 08/12/2026. Consultas ao catálogo DEV e testes negativos sem credenciais reais. Publicação 62309601a8c1e322e5fea85c49d87ab012e462f8 confirmada na intervenção anterior. Advisors: 37 tabelas com RLS sem política (INFO), 3 funções SECURITY DEFINER acessíveis a anon, 58 a authenticated e proteção contra senha vazada desabilitada (WARN). Catálogo: 38/38 tabelas operacionais com RLS; nenhuma com grant direto de INSERT/UPDATE/DELETE aos papéis comuns; uma com SELECT para authenticated, protegida por política de ação e escopo de loja. A inspeção da política e dos auxiliares confirma consulta de identidade e vínculo ativo no banco. A função de proteção automática RLS possui retorno event_trigger. Inspeção das funções da consulta individual confirmou validação de entradas, limitação de tentativas, expiração, hash de sessão, verificação do vínculo ativo e restrição por titular. Três entradas sintéticas negativas (token malformado, token fictício, ausência de credenciais) retornaram NULL, conforme esperado. Não foram consultados nomes ou lançamentos reais. Os testes não equivalem a validação HTTP, revogação integral, expiração real, teste de limitação de tentativas nem auditoria de todas as funções privilegiadas. Avaliar minimização de dados do seletor público e revogação de sessão após alteração cadastral sem modificar o fluxo homologado sem decisão do responsável. H10 e H17 não encerrados. H18 continua bloqueado por ausência de backup restaurável verificado e ambiente isolado autorizado. Nenhuma alteração funcional ou de banco realizada.

### Rodada final — colaboradores, agenda e interface (10/12/2026)

Referência de base: b9f3ecec71ac4df978f9c05c8a451dc5e1107925, publicação DEV 245 e diagnóstico do controlador 54 aprovados. As 114 verificações anteriores foram relatadas em 08/12 e não constituem aceite das funcionalidades adicionadas depois.

| ID | Cenário | Aceite esperado | Situação |
|---|---|---|---|
| C01 | Cargos | Criar, editar, contar vínculos, inativar e reativar; manter cargo inativo em vínculo existente e impedir nova atribuição | Pendente |
| C02 | Colaboradores | Cadastro setorial, vínculo existente, encerramento e reativação sem alterar outras atuações | Pendente |
| C03 | Jornada | Salvar jornada, conferir minutos e histórico | Pendente |
| C04 | Registros | Categorias autorizadas, datas, ocorrências privadas, férias e folgas | Pendente |
| C05 | Agenda | Evento compartilhado por padrão, recorrência, edição e cancelamento de ocorrência/série | Pendente |
| C06 | Agenda inicial | Calendário mensal, lista, navegação diária e retorno ao período completo | Pendente |
| C07 | Novo evento | Atalho exige consulta de colaboradores e agenda e gestão de eventos; seleciona pessoa vigente e reutiliza formulário protegido | Pendente |
| C08 | Escopo | Duas lojas, perfis restritos, privacidade e ausência de dados após saída/alteração de sessão | Pendente |
| C09 | Interface | Menus, foco, paleta, desktop e celular, sem sobreposição | Pendente |
| C10 | Regressão | Solicitações, entregas, produção, coletor, autenticação e horas | Pendente |

Executar em DEV, com dados de teste autorizados. Registrar commit efetivamente publicado, resultado e evidência sem dados pessoais. A liberação oficial continua condicionada a backup verificável, ensaio do delta SQL, revisão residual de segurança e autorização explícita. Otimização geral e ampliação de auditoria ficam em etapa posterior, sem dispensar requisitos de segurança e histórico.

### Complemento — edição e exclusão de registros
- Migração DEV: `supabase/colaboradores/registros-edicao-exclusao-v1.sql`. Edição e exclusão lógica exigem as permissões de consulta e gestão da categoria original e, na edição, da categoria resultante; observações privadas compartilhadas exigem também consulta e gestão funcional. Histórico anterior protegido por RLS e sem grants diretos.
- Revisão otimista compartilhada com a agenda. A exclusão integral na ficha remove todas as ocorrências da agenda e mantém auditoria; na agenda, a exclusão de uma ocorrência ou série a partir de hoje preserva o registro original. Ajustes existentes da agenda impedem mudança silenciosa de tipo, datas e recorrência na ficha.
- Homologar com registros sintéticos: editar datas/título/observação, excluir faltas/advertências/atestados/férias/folgas, excluir evento único e série, conferir agenda e histórico, rejeitar revisão desatualizada, negar usuário sem permissão ou de outra loja. Não utilizar registros reais no teste.

### Complemento — ficha integrada e jornada
- Validar abertura da ficha, troca entre Resumo/Jornada/Registros/Histórico, edição e exclusão sem fechamento da ficha, retorno à listagem com filtros, e perda de autorização/logout limpando dados. Verificar cópia de horários para dias úteis, marcados, todos e dia individual; confirmação de sobrescrita; jornada continua exigindo validação e nova vigência. Em agenda, validar cadastro rápido independente. A revisão das janelas existentes deve incluir fluxos de confirmação, cancelamento e gravação, sem substituir limpezas deliberadas de sessão.

### Revisão de navegação entre janelas
- Ficha, jornada e registros: incorporados à janela principal; salvar/atualizar sem fechar o contêiner. Novo evento rápido segue independente. Registros e eventos passam a ser acessados pela ficha, sem duplicar a aba principal de colaboradores.
- Solicitações: seletor de devoluções elegíveis permanece aberto sob o formulário de estorno; cancelar/ESC mantém busca e página; criação confirmada ou resultado incerto atualiza a lista antes de nova tentativa.
- Perfis personalizados: atualização preserva busca, situação e página da listagem.
- Revisão estática de fluxos de diálogo no controlador central, funcionários locais, cargos, produção, coletor, cálculo de horas, consulta pública e motorista. Fechamentos de sessão, troca explícita de módulo e limpeza por revogação de autorização não foram suprimidos. Homologação manual de cada encadeamento continua necessária.

### Complemento — resumo funcional da ficha
- Conferir jornada vigente (não a programada), carga semanal líquida, dias trabalhados, tempo no vínculo e situação. Próximos compromissos de 30 dias vinculados pelo ID autorizado da ficha, incluindo exceções da agenda; máximo de cinco. Férias e folgas conforme registros autorizados do ciclo atual. Último registro funcional lançado sem exibir observação privada. Verificar acesso restrito, respostas tardias após troca de aba/fechamento/logout e atualização após alterações na jornada e nos registros. Nenhuma nova RPC ou alteração SQL.

### Agenda na gestão de colaboradores
- Aba Agenda permanece no módulo, com lista mensal por padrão, filtros independentes de período, loja e categoria e paginação. Testar troca de abas preservando filtros da equipe, consultas tardias, edição/exclusão de ocorrência e série no editor compartilhado, cadastro rápido e atualização no mesmo local, permissões e logout. A agenda completa mantém seu calendário e fluxo próprios.

### Consolidação final — 10/12/2026

Publicação 262 e diagnóstico 64 aprovados; 343/343 testes automatizados, sem falhas ou ignorados. A rodada única F01–F10 está em [candidato de liberação](liberacao/candidato-2026-12-10.md). As 114 verificações de 08/12 são evidências históricas, não substituem a validação posterior. Cinco consultas novas rejeitaram identidade sintética inexistente em transação somente leitura. Homologação no navegador e recuperação continuam pendentes.
