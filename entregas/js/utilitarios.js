function normalizarDataISO(valor) {
  if (!valor) return "";
  const texto = String(valor).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(texto)) return texto.slice(0, 10);
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(texto)) {
    const p = texto.split("/");
    return `${p[2]}-${p[1]}-${p[0]}`;
  }
  return texto;
}

function formatarMoedaBR(valor) {
  return portalFormatarMoedaBR(valor);
}

function moedaParaNumero(texto) {
  return parseNumeroSeguro(texto);
}

function mascaraMoedaEntrega(input) {
  portalMascaraMoeda(input, false);
}

function mascaraCPFEntrega(input) {
  portalMascaraCPF(input, true);
}

function validarCPFEntrega(cpf) {
  return portalValidarCPFReal(String(cpf || ""));
}

function verificarCPFEntrega(input) {
  if (!input || input.value.trim() === "") return;
  if (!validarCPFEntrega(input.value)) {
    input.setCustomValidity("CPF inválido. Verifique os números digitados.");
    input.reportValidity();
  } else {
    input.setCustomValidity("");
  }
}

function mascaraTelefoneEntrega(input) {
  portalMascaraTelefone(input, false);
}

function obterDataHojeISO() {
  return portalObterHojeISO();
}

function obterPrimeiroDiaMesISO(dataISO) {
  const base = dataISO || obterDataHojeISO();
  return `${base.slice(0, 7)}-01`;
}

function formatarDataISOparaBR(dataISO) {
  if (!dataISO || !/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) return dataISO || "-";
  const partes = dataISO.split("-");
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function escaparHTML(texto) {
  const valor = texto === null || texto === undefined ? "" : String(texto);
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function slugTextoArquivo(texto) {
  return String(texto || "relatorio")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

