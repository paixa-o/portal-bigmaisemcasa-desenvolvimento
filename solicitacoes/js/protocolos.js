
/**
 * Retorna o Estorno ativo (não cancelado) vinculado a uma DEV.
 * Se o EST estiver Cancelado, retorna undefined (liberando a DEV).
 */
function obterEstornoVinculado(protocoloDev, ignorarProtocoloEst = "") {
  return cacheSolicitacoes.find(
    (s) =>
      s.tipo === "EST" &&
      s.protocolo !== ignorarProtocoloEst &&
      s.protocoloDevolucao === protocoloDev &&
      s.status !== "Cancelada"
  );
}

