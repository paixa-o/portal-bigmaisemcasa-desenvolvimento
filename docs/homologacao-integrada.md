# Roteiro de homologação integrada e aceite

Ambiente DEV exclusivamente. Referência inicial: 3d660529ce1e0ba0adb7cafa9a4868d07d11ccce. Não executar sobre dados reais. Não promover automaticamente para produção.

## Critérios de aceite

Cada cenário deve registrar commit, data, ambiente, responsável, resultado observado e evidência sem credenciais ou dados pessoais. Qualquer falha de autorização, integridade financeira, perda de dados, cálculo ou recuperação impede a liberação. Testes unitários e simulações SQL não substituem execução funcional. Os 19 cenários abaixo ainda não foram executados integralmente. Os resultados negativos preliminares constam em [homologacao-seguranca-dev.md](homologacao-seguranca-dev.md).

| ID | Área | Resultado esperado | Pré-requisito | Situação |
|---|---|---|---|---|
| H01 | Autenticação | Primeiro acesso e recuperação com conta de teste; link usado ou expirado é rejeitado | Conta de teste e acesso ao navegador | parcialmente aprovado |
| H02 | Sessão | Renovação, expiração, saída e revogação sem perda indevida de edição | Sessões de teste | pendente |
| H03 | Permissões | Usuários de duas lojas consultam somente o escopo permitido; administrador conforme perfil | Duas contas e registros sintéticos | parcialmente aprovado |
| H04 | Permissões | Usuário inativo e perfil sem ação não executam RPC protegida | Contas de teste | parcialmente aprovado |
| H05 | Administração | Cadastrar, editar, inativar e reativar funcionário sem reativar acesso indevidamente; extras preservados | Cadastro sintético | parcialmente aprovado |
| H06 | Solicitações | Devolução, troca, recolhimento, conversão e cancelamento; filtros e concorrência | Pedidos sintéticos | pendente |
| H07 | Financeiro | Estorno pendente editável, vínculo financeiro preservado, comprovante privado; finalizados bloqueados conforme regras | Solicitações sintéticas | pendente |
| H08 | Documentos | Canhoto duas vias, paginação e impressão sem cortes; comprovante com aviso documental | Navegador e impressão/PDF | pendente |
| H09 | Entregas | Lançamento e edição, tarifa histórica, totais, competência fechada, relatórios RH | Entregas sintéticas | pendente |
| H10 | Motoristas | URL antiga e atual; chapa válida, inválida, sessão expirada e limitação de tentativas | Entregador de teste | pendente |
| H11 | Horas | Comparar cálculo integrado e independente, virada de dia e pausas | Casos de referência aprovados | pendente |
| H12 | Produção | Importação, separação por departamento, designação, mapas e relatório do separado/designado | Pedidos de homologação | pendente |
| H13 | Coletor | Operação offline, fila, sincronização, conflito, pesáveis e etiquetas | Dispositivo e dados de teste | pendente |
| H14 | Realtime | Duas sessões, canal próprio, reconexão e edição protegida | Dois navegadores/contas de teste | pendente |
| H15 | Visual | Celular e desktop, menus, diálogos, impressão e atualização de cache | Navegadores e dispositivo móvel | pendente |
| H16 | Storage | Download autorizado e não autorizado, escopo, expiração e arquivo inválido | PDF sintético e duas contas | pendente |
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
