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
