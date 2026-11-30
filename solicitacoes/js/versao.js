// Preenche selo e rodapé com a versão atual do config.js
const badgeVersao = document.getElementById("badge-versao-portal");
if (badgeVersao && typeof VERSAO_PORTAL !== "undefined") {
  badgeVersao.textContent = VERSAO_PORTAL;
}
const elVersaoRodape = document.getElementById("versao-sistema");
if (elVersaoRodape && typeof VERSAO_PORTAL !== "undefined") {
  elVersaoRodape.textContent = `Versão ${VERSAO_PORTAL}`;
}

