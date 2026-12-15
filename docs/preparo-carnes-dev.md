# Preparo de carnes DEV
Canal de início registrado na designação, não inferido a partir do departamento. Designações ainda sem canal e sem baixa podem ser abertas no tablet; as anteriores com baixa permanecem na gestão convencional quando a origem não é conhecida. A aba Açougue pesquisa pedido, mostra registros e envia alternativas do cadastro real com quantidade e observação. Alternativa é tarefa vinculada ao original, não altera pedido comercial. A baixa direta usa quantidade designada. Preços de alternativas indisponíveis no catálogo não são inventados. Operação do tablet requer internet; fila offline convencional preservada e precisa estar vazia. SQL e Edge exclusivos DEV. Não foram criados pedidos/produtos/designações de teste. Homologação real pendente.
## Avulsas
A gestão envia sugestões independentes de designação, com pedido manual, loja, açougueiro, produto, SKU, EAN, unidade, quantidade, observação e valor opcional. Não cria pedido nem produto. O tablet prioriza as sugestões depois do item em curso. A fila local anterior permanece no equipamento; somente designações com registros pendentes ficam bloqueadas, com tentativa de conciliação autorizada pelo canal. Designação 43 identificada como açougue com base na evidência da homologação, sem alterar itens.

## Consulta de dados avulsos
Loja identificada pelo pedido quando encontrado sem ambiguidade dentro do escopo; preenchimento manual se não localizado. Produto pesquisado no catálogo real e revalidado no servidor por SKU, EAN, descrição e unidade. Máscara KG com três decimais; UN inteira. Preço omitido no formulário e na exibição avulsa, mantido nos preparos de pedidos designados. Destinatário continua sendo um separador habilitado da loja. Nenhuma sugestão real enviada durante os testes de consulta.

## Busca dinâmica
Tablet e gestão consultam após 350 ms sem digitação, a partir de dois caracteres, ignorando respostas antigas e exigindo seleção do produto. Aceita SKU, EAN, nome e código de balança (EAN de produto de peso sem dígito final, inclusive zeros à esquerda). Correspondências exatas primeiro, código de balança depois. Nenhum dado operacional criado para teste.

## Confirmação do cliente
A sugestão do açougueiro permanece na gestão até confirmação manual do cliente. Aprovação e recusa registram usuário e horário; apenas aprovada entra na fila. Sugestão avulsa da gestão exige declaração explícita de autorização antes do envio. Histórico anterior preservado sem inventar autorização; não altera pedido comercial. Não foram realizados preparos ou aprovações de teste.

## Ordem de envio e decisões
Fila normal por data de criação da designação, ID como desempate, pedido e nome do produto. Apenas o item já apresentado permanece em preparo; sugestões autorizadas e avulsas liberadas entram depois dele por horário de liberação. O painel mostra a designação em cada item. Gestão registra diretamente o botão explícito de autorização/recusa sem confirmação nativa; consulta concorrente é invalidada, feedback permanece visível e estado é reconsultado. Nenhuma autorização registrada em nome do cliente durante a correção.

## Detalhes da autorização
Motivo da falta permanece no original. Observação da proposta é distinta; gestão confirma peso/unidade e instruções acordadas antes de liberar a alternativa. Sem instruções especiais, registra vazio explicitamente. Alternativas antigas aprovadas mas pendentes sem detalhes ficam bloqueadas até completar confirmação; as já concluídas preservam histórico. Tablet usa exclusivamente valores autorizados e valida a versão da autorização no servidor. Nenhuma autorização de teste criada.

## Sugestão simplificada
Açougueiro seleciona somente o produto alternativo, ou registra falta sem sugestão. Quantidade da proposta pode ser nula; gestão confirma quantidade e preparo, sem inferir conversão entre KG e UN. Mantém histórico anterior.

## Balcão e conclusão automática
Painel aceita departamento ACOUGUE e designações de PERECIVEIS cujo grupo congelado no envio é PERECÍVEIS DE BALCÃO; demais perecíveis permanecem no coletor. Canal ainda é definido na primeira abertura, sem transferir designações em execução. O painel conclui automaticamente designações integralmente registradas durante consultas e baixas, pela RPC existente, respeitando sugestões e revisão. Falhas de encerramento ficam visíveis e são reavaliadas na próxima atualização. Não finaliza o pedido comercial.

## Gestão visual e histórico diário
Responsável designa; açougueiro prepara ou registra falta e sugestão opcional; atendimento consulta o cliente externamente e registra decisão, peso e corte; alternativa autorizada retorna à fila prioritária. Gestão agrupa por resultado do item, preserva original e alternativa e mantém encerramentos de hoje consultáveis. Histórico diário do tablet consulta eventos reais por data, separador e lojas autorizadas, agrupados por pedido, com filtros locais. Contadores de preparados/faltas incluem encerrados e avulsas; recusas separadas; fila atual é independente. Nenhuma mensagem ao cliente enviada automaticamente.

## Modo de foco
Tela cheia usa a raiz do painel, com cartão atual centralizado, nome, peso, preparo e ações ampliados. Oculta fila lateral e resumo detalhado, mantém fila compacta, avisos, atualização e histórico. Esc ou botão de saída restauram a interface; navegadores sem Fullscreen API usam foco CSS. Nenhuma mudança na fila ou nos registros operacionais.

## Período operacional e QR Code
Gestão e tablet exibem hoje pela previsão de entrega/retirada. Apenas a gestão possui seletor de período (hoje, amanhã, hoje e amanhã, ontem e todas as datas disponíveis). O tablet usa exclusivamente o dia vigente em São Paulo, sem seletor de período, incluindo sugestões autorizadas e avulsas; a data de consulta do histórico permanece independente. Pesquisa de pedido na gestão ignora o recorte. Avulsas usam a previsão inequívoca do pedido ou a data de envio. Histórico permanece independente; encerramento automático considera todos os itens da designação, inclusive os ocultos pelo filtro. QR local aponta exclusivamente ao painel DEV, sem credenciais; aba Açougue antes de Acesso ao coletor.

Acesso direto ao painel usa botão secundário com ícone de abertura externa, inclusive na janela QR; abre nova guia sem compartilhar o contexto da janela de origem. Limpar filtros na gestão restaura Hoje.
