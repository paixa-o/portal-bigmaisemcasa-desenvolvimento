// 10.10C4 — modelos locais para revisão. Não envia nem registra comunicações.
const devComAviso = 'SIMULAÇÃO DEV — SEM VALIDADE — NÃO ENVIAR';
function devComMontar(o, canal) {
  if (!o || !['DEV','TRC','EST'].includes(o.tipo) || !/^DEV-TESTE-\d{1,12}$/.test(o.numeroPedido || '') || !devAuthTokenValido(o.revisao)) return null;
  if (!['Em andamento','Concluída','Cancelada','Aguardando Financeiro'].includes(o.status) || (o.status === 'Aguardando Financeiro' && o.tipo !== 'EST')) return null;
  if (!['whatsapp','email'].includes(canal) || (canal === 'email' && o.tipo !== 'EST')) return null;
  const texto = v => String(v ?? '').replace(/[\r\n\u0000-\u001f\u007f]/g,' ').trim() || 'Não informado';
  const tipo = {DEV:'devolução',TRC:'troca',EST:'estorno'}[o.tipo];
  const base = [`Protocolo: ${texto(o.protocolo)}`,`Pedido: ${texto(o.numeroPedido)}`,`Loja: ${texto(o.loja)}`,`Status: ${o.status}`];
  const itens = Array.isArray(o.produtos) ? o.produtos.map(p => `- ${texto(p.quantidade)} ${texto(p.unidade)} x ${texto(p.descricao)} (SKU: ${texto(p.sku)})`) : [];
  if (canal === 'whatsapp') {
    let situacao;
    if (o.status === 'Cancelada') situacao = `A solicitação fictícia de ${tipo} foi cancelada no ambiente de teste.`;
    else if (o.tipo === 'EST' && o.pedidoNaoPago === true) situacao = 'Registro fictício de pedido não pago. Não há estorno financeiro.';
    else if (o.status === 'Concluída') situacao = `A solicitação fictícia de ${tipo} foi concluída no ambiente de teste.${o.tipo==='EST'?' Nenhum pagamento foi realizado.':''}`;
    else if (o.status === 'Aguardando Financeiro') situacao = 'O estorno fictício está aguardando a etapa financeira simulada. Nenhum pagamento foi realizado.';
    else situacao = `A solicitação fictícia de ${tipo} foi registrada e está em andamento.${o.tipo!=='EST'?(o.coletaTeste==='coleta'?' Coleta fictícia no endereço de teste; nenhum agendamento real.':' Entrega em loja.') :''}`;
    const detalhes = o.tipo==='EST' ? [`Devolução vinculada: ${texto(o.protocoloDevolucao)}`,`Valor fictício: ${o.pedidoNaoPago===true?'R$ 0,00 (Não pago)':texto(o.valorEstorno)}`] : [o.compraInteira?'Compra inteira.':'Itens da solicitação:',...itens];
    return {titulo:'Prévia de WhatsApp (DEV)', texto:[devComAviso,'','Olá, Cliente de Teste! Aqui é do Bigmais em Casa.',situacao,'',...base,...detalhes,...(o.status==='Cancelada'?['Motivo de teste: '+texto(o.motivoCancelamento)]:[]),'','Bigmais em Casa, é diferente!','',devComAviso].join('\n')};
  }
  const naoPago=o.pedidoNaoPago===true;
  const fase=({'Em andamento':'Rascunho em preparação — não encaminhado.','Aguardando Financeiro':'Aguardando revisão financeira simulada — nenhum e-mail enviado.','Concluída':'Simulação concluída — nenhum pagamento ou baixa fiscal real.','Cancelada':'Simulação cancelada — não executar pagamento ou baixa fiscal.'})[o.status];
  const assunto=`[DEV — NÃO ENVIAR] ${naoPago?'Cancelamento / Baixa Fiscal (Pedido Não Pago)':'Solicitação de Estorno'} - ${texto(o.numeroPedido)} | SEQ ${texto(o.sequenciaCliente)}`;
  return {titulo:'Prévia de e-mail financeiro (DEV)',texto:[devComAviso,`Assunto: ${assunto}`,'','Olá,','Segue registro exclusivamente fictício para revisão do fluxo. Nenhuma instrução de pagamento.',fase,'',...base,`Data de solicitação: ${texto(o.dataSolicitacao)}`,'','CONTROLE INTERNO DO SETOR E-COMMERCE',`Devolução vinculada: ${texto(o.protocoloDevolucao)}`,'','DADOS DO CLIENTE','Cliente de Teste (sem dados de contato)',`Sequência Cliente (SEQ): ${texto(o.sequenciaCliente)}`,'','DADOS FISCAIS E FINANCEIROS',`NF do Pedido: ${texto(o.nfPedido)}`,`NF da Devolução: ${texto(o.nfDevolucao)}`,`Valor do Pedido: ${naoPago?'R$ 0,00 (Não pago)':texto(o.valorPedido)}`,`Valor Devolvido: ${naoPago?'R$ 0,00 (Não pago)':texto(o.valorDevolvido)}`,`Forma de Pagamento: ${naoPago?'Não pago':texto(o.formaPagamento)}`,naoPago?'Sem estorno financeiro.':'Valores simulados; não efetuar pagamento.',`Motivo: ${texto(o.motivo)}`,...(['Estorno fictício de desenvolvimento','Simulação de conferência fiscal','Simulação de divergência no pedido'].includes(o.observacao)?['Observação de teste: '+o.observacao]:[]),...(o.status==='Cancelada'?['Motivo de cancelamento: '+texto(o.motivoCancelamento)]:[]),'','Atenciosamente, Equipe E-commerce Bigmais em Casa.',devComAviso].join('\n')};
}
