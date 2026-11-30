const CHAVE_ENTREGADORES = "bigmais-dev:portal_bigmais_entregadores_v1";
const CHAVE_LANCAMENTOS_ENTREGAS = "bigmais-dev:portal_bigmais_lancamentos_entregas_v1";
const ITENS_POR_PAGINA = 10;

let entregadores = [];
let lancamentosEntregas = [];
let paginaEntregadores = 1;
let paginaHistorico = 1;
let filtroFuncaoLancamento = "TODOS";

function normalizarStatusEntregador(valor) {
  const texto = String(valor || "").trim().toLowerCase();
  return texto === "inativo" ? "Inativo" : "Ativo";
}

function normalizarTextoBusca(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseNumeroSeguro(valor) {
  if (typeof valor === "number") return isNaN(valor) ? 0 : valor;
  const limpo = String(valor || "")
    .replace(/[R$\s]/g, "")
    .replace(/\.(?=\d{3}(?:,|$))/g, "")
    .replace(",", ".");
  const n = parseFloat(limpo);
  return isNaN(n) ? 0 : n;
}

