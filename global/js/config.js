const VERSAO_PORTAL = "v4.3.33";

// Ambiente DEV em manutenção: nenhuma URL da API de produção é permitida.
const AMBIENTE_PORTAL = "desenvolvimento";
const API_DEV_LIBERADA = false;
const URL_API_PLANILHA = "";

// Barreira temporária. Não usa fetch, nem mesmo se receber uma URL válida.
async function portalFetchApi() {
  throw new Error("API DEV bloqueada durante a integração segura.");
}

const CARGOS_HIERARQUIA = [
  { cargo: "Admin", nivel: 6 },
  { cargo: "Gerente", nivel: 5 },
  { cargo: "Encarregado", nivel: 4 },
  { cargo: "Orientador Técnico", nivel: 4 },
  { cargo: "Assistente de Atendimento", nivel: 3 },
  { cargo: "Assistente de E-commerce", nivel: 3 },
  { cargo: "Motorista", nivel: 2 },
  { cargo: "Ajudante", nivel: 1 },
  { cargo: "Auxiliar de E-commerce", nivel: 1 },
  { cargo: "Auxiliar de Separação de Perecíveis", nivel: 1 },
];

const LOJAS_DISPONIVEIS = [
  "Loja 8 - Bigmais Vila Isa",
  "Loja 9 - Bigmais São Pedro",
];

const PERMISSOES_POR_CARGO = {
  admin: {
    nome: "Admin",
    nivel: 6,
    solicitacoes: true,
    entregas: true,
    producao: true,
    criarUsuarios: true,
  },
  gerente: {
    nome: "Gerente",
    nivel: 5,
    solicitacoes: true,
    entregas: true,
    producao: true,
    criarUsuarios: false,
  },
  encarregado: {
    nome: "Encarregado",
    nivel: 4,
    solicitacoes: true,
    entregas: true,
    producao: true,
    criarUsuarios: false,
  },
  "orientador-tecnico": {
    nome: "Orientador Técnico",
    nivel: 4,
    solicitacoes: true,
    entregas: false,
    producao: true,
    criarUsuarios: false,
  },
  "assistente-de-atendimento": {
    nome: "Assistente de Atendimento",
    nivel: 3,
    solicitacoes: true,
    entregas: false,
    producao: false,
    criarUsuarios: false,
  },
  "assistente-de-e-commerce": {
    nome: "Assistente de E-commerce",
    nivel: 3,
    solicitacoes: true,
    entregas: true,
    producao: true,
    criarUsuarios: false,
  },
  motorista: {
    nome: "Motorista",
    nivel: 2,
    solicitacoes: false,
    entregas: true,
    producao: false,
    criarUsuarios: false,
  },
  ajudante: {
    nome: "Ajudante",
    nivel: 1,
    solicitacoes: false,
    entregas: false,
    producao: true,
    criarUsuarios: false,
  },
  "auxiliar-de-e-commerce": {
    nome: "Auxiliar de E-commerce",
    nivel: 1,
    solicitacoes: true,
    entregas: true,
    producao: true,
    criarUsuarios: false,
  },
  "auxiliar-de-separacao-de-pereciveis": {
    nome: "Auxiliar de Separação de Perecíveis",
    nivel: 1,
    solicitacoes: false,
    entregas: false,
    producao: true,
    criarUsuarios: false,
  },
};

// Não publicar nem reutilizar a lista de usuários de produção.
const USUARIOS_PREDEFINIDOS = [];
