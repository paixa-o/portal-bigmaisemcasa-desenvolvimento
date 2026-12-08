'use strict';

// Contratos de comprovantes financeiros e documentos usados nas comunicações.
// A autorização, gravação, leitura de arquivo e ciclo de vida de URLs continuam
// sob responsabilidade dos fluxos existentes e do servidor.

function portalValidarPreparacaoComprovante(r, data) {
  if (data?.protocolo !== r.protocolo || data.status !== 'Aguardando Financeiro' ||
      !(/^[a-f0-9]{32}$/).test(data.revisao || '')) {
    throw new Error('Estorno indisponível.');
  }
}

function portalDecodificarComprovante(r, data, decodificar) {
  if (!data?.ok) throw new Error(data?.mensagem || 'Acesso não confirmado.');
  if (data.protocolo !== r.protocolo || data.nome !== r.protocolo + '.pdf' ||
      typeof data.pdf !== 'string' || data.pdf.length > 13981016 ||
      !Number.isSafeInteger(data.bytes) || data.bytes < 16 || data.bytes > 10485760) {
    throw new Error('Resposta inválida.');
  }
  const raw = decodificar(data.pdf);
  if (raw.length !== data.bytes) throw new Error('Tamanho inválido.');
  return raw;
}

function portalValidarMensagemComprovante(r, o) {
  if (o?.protocolo !== r.protocolo || o.tipo !== 'EST' ||
      o.status !== 'Concluída' || o.loja !== r.loja ||
      !portalValidarCodigoHexadecimal(o.revisao)) {
    throw Error('Dados da mensagem não confirmados.');
  }
}

function portalValidarDocumentoComunicacao(r, o) {
  if (!o || o.protocolo !== r.protocolo || o.tipo !== r.tipo ||
      o.loja !== r.loja || o.status !== r.status ||
      !portalValidarCodigoHexadecimal(o.revisao)) {
    throw Error('Registro alterado. Atualize a consulta.');
  }
}

function portalArquivoComprovanteValido(file, aceite) {
  return !(!file || !(/\.pdf$/i).test(file.name) ||
    file.size < 16 || file.size > 10485760 || !aceite());
}

function portalValidarConclusaoComprovante(r, data) {
  if (!data?.ok || data.protocolo !== r.protocolo) {
    throw new Error(data?.mensagem || 'Conclusão não confirmada.');
  }
}

// Preparação dos dados dos canhotos e detalhes; impressão permanece no controlador.

function portalMontarDadosCanhoto(o, documentosLiberados) {
  if (
    !o ||
    !['DEV', 'TRC'].includes(o.tipo) ||
    !['Em andamento', 'Concluída'].includes(o.status) ||
    !(
      o.canhotoLiberado === true ||
      (o.canhotoLiberado === undefined && documentosLiberados(o))
    ) ||
    !/^\d{1,20}$/.test(o.numeroPedido || '') ||
    typeof o.entregueEmLoja !== 'boolean' ||
    !o.cliente?.nome
  )
    return null;
  if (
    !Array.isArray(o.produtos) ||
    typeof o.compraInteira !== 'boolean' ||
    (!o.compraInteira && !o.produtos.length) ||
    o.produtos.length > 20
  )
    return null;
  const normalizados = o.produtos.map((p) => {
    if (
      !p ||
      !['string', 'number'].includes(typeof p.sku) ||
      !String(p.sku).trim() ||
      typeof p.descricao !== 'string' ||
      !p.descricao.trim()
    )
      return null;
    const u = String(p.unidade).trim().toLowerCase(),
      unidade = u === 'kg' ? 'Kg' : u === 'un' ? 'Un' : null;
    const q = String(p.quantidade ?? '').trim();
    if (!unidade || !/^\d{1,6}(?:[,.]\d{1,3})?$/.test(q)) return null;
    const n = Number(q.replace(',', '.'));
    if (n <= 0 || (unidade === 'Un' && !Number.isInteger(n))) return null;
    return {
      ...p,
      sku: String(p.sku),
      unidade,
      quantidade: unidade === 'Kg' ? n.toFixed(3).replace('.', ',') : String(n),
    };
  });
  if (normalizados.some((p) => !p)) return null;
  o = { ...o, produtos: normalizados };
  const loja = o.entregueEmLoja === true,
    troca = o.tipo === 'TRC',
    acao = troca ? 'troca' : 'devolução',
    texto = (v) =>
      String(v ?? '')
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim() || '—';
  const produtos = o.produtos.map((p) => ({
    sku: texto(p.sku),
    ean: texto(p.ean),
    descricao: texto(p.descricao),
    quantidade: texto(p.quantidade) + ' ' + p.unidade,
  }));
  const dados = [
    ['Protocolo', texto(o.protocolo)],
    ['Pedido', texto(o.numeroPedido)],
    [
      'Loja',
      texto(o.loja) + (o.lojaCnpj ? ' · CNPJ ' + portalFormatarDocumento(o.lojaCnpj) : ''),
    ],
    ['Data da solicitação', texto(o.dataSolicitacao)],
    ['Status', o.status],
    ['Atendente', texto(o.solicitante)],
    ...(o.tipo === 'DEV' && o.nfPedido ? [['NF do pedido', texto(o.nfPedido)]] : []),
    ...(o.tipo === 'DEV' && o.sequenciaCliente
      ? [['SEQ do cliente', texto(o.sequenciaCliente)]]
      : []),
  ];
  const cliente =
    texto(o.cliente.nome) +
    ' | ' +
    portalTipoDocumento(o.cliente.cpf) +
    ': ' +
    texto(portalFormatarDocumento(o.cliente.cpf)) +
    ' | Telefone: ' +
    texto(portalFormatarTelefone(o.cliente.telefone));
  const endereco = loja
    ? 'ENTREGUE EM LOJA'
    : ['rua', 'numero', 'bairro', 'cidade', 'estado', 'cep', 'complemento']
        .map((k) => texto(o.endereco?.[k]))
        .join(' — ');
  const observacao = texto(o.observacao);
  const titulo = troca
    ? 'CANHOTO DE TROCA'
    : loja
      ? 'COMPROVANTE DE DEVOLUÇÃO EM LOJA'
      : 'CANHOTO DE RECOLHIMENTO';
  return {
    dados,
    cliente,
    endereco,
    loja,
    motivo: texto(o.motivo),
    observacao,
    produtos,
    compraInteira: o.compraInteira,
    concluida: o.status === 'Concluída',
    acao,
    dataOperacao: loja
      ? troca
        ? 'Data/Hora da Troca'
        : 'Data/Hora da Entrega'
      : 'Data/Hora da Coleta',
    assinaturas: [
      'Assinatura do Cliente / Responsável',
      'Nome Legível / Doc. (RG ou CPF)',
      loja ? 'Assinatura do Atendente / Loja' : 'Assinatura do Motorista',
    ],
    vias: [
      {
        rotulo: loja ? '1ª VIA — EMPRESA / LOJA' : '1ª VIA — EMPRESA / MOTORISTA',
        titulo,
        termo: loja
          ? `Declaração de ${acao} presencial dos itens na unidade Bigmais em Casa.`
          : `Declaração de ${troca ? 'troca/recolhimento' : 'recolhimento para devolução'} pelo motorista do Bigmais em Casa.`,
      },
      {
        rotulo: `2ª VIA — CLIENTE (COMPROVANTE DE ${acao.toUpperCase()})`,
        titulo: troca
          ? 'COMPROVANTE DE TROCA'
          : loja
            ? 'COMPROVANTE DE DEVOLUÇÃO'
            : 'COMPROVANTE DE RECOLHIMENTO',
        termo: `Comprovante do cliente referente aos itens ${troca ? 'trocados' : loja ? 'entregues para devolução' : 'recolhidos para devolução'} ao Bigmais em Casa.`,
      },
    ],
  };
}

function portalCamposDetalhesSolicitacao(r, o) {
  return [
  ['Protocolo', o.protocolo],
  ['Data', o.dataSolicitacao],
  ['Tipo', o.tipo],
  ['Status', o.status],
  ['Loja', o.loja],
  ['CNPJ da loja', o.lojaCnpj ? portalFormatarDocumento(o.lojaCnpj) : null],
  ['Pedido', o.numeroPedido],
  ['Solicitante', o.solicitante],
  ['Cliente', o.cliente?.nome],
  ['CPF/CNPJ', portalFormatarDocumento(o.cliente?.cpf)],
  ['Telefone', o.cliente?.telefone],
  [
    'Recebimento',
    o.tipo === 'EST' ? 'Estorno' : o.entregueEmLoja ? 'Entrega em loja' : 'Coleta',
  ],
  [
    'Endereço',
    o.tipo === 'EST'
      ? 'Vinculado à devolução'
      : o.entregueEmLoja
        ? 'Entregue em loja'
        : Object.values(o.endereco || {})
            .filter(Boolean)
            .join(', '),
  ],
  ['Compra inteira', o.tipo === 'EST' ? null : o.compraInteira ? 'Sim' : 'Não'],
  ['Devolução vinculada', o.protocoloDevolucao],
  ['NF do pedido', o.nfPedido],
  ['NF devolução', o.nfDevolucao],
  ['SEQ', o.sequenciaCliente],
  ['Forma de pagamento', o.formaPagamento],
  ['Valor do pedido', o.valorPedido],
  ['Valor devolvido', o.valorDevolvido],
  ['Valor estorno', o.valorEstorno],
  ['Motivo', o.motivo],
  [
    'Observação',
    [
      o.observacao,
      r.tipo === 'DEV' && r.dev_vinculada
        ? 'EST vinculado: ' + (r.estornos_vinculados || []).join(', ')
        : '',
    ]
      .filter(Boolean)
      .join(' • '),
  ],
  [
    'Proteção financeira',
    r.tipo === 'DEV' && r.dev_vinculada
      ? 'Devolução vinculada a estorno. Edição e reabertura bloqueadas.'
      : null,
  ],
  ['Motivo cancelamento', o.motivoCancelamento],
];
}
