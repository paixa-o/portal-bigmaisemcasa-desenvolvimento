let cacheSolicitacoes = [];
let limiteExibicaoTabela = 10;
const TAMANHO_LOTE_TABELA = 10;
let protocoloEmConferencia = null;
let itensEmConferencia = [];
let compraInteiraEmConferencia = false;
let protocoloEmCancelamento = null;
let ultimoCodigoConferencia = "";

// Variáveis para Edição de DEV/TRC
let protocoloEmEdicao = null;
let itensEmEdicao = [];
let ultimoCodigoEdicao = "";

// Variáveis para Edição de EST
let protocoloEstornoEmEdicao = null;
let devAnteriorEdicaoEstorno = "";

// Prioridade de exibição dos status na tabela (usada após a data de solicitação)
const PRIORIDADE_STATUS_TABELA = {
  "Em andamento": 1,
  "Aguardando Financeiro": 2,
  "Concluída": 3,
  "Cancelada": 4,
};

