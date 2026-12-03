// Transporte exclusivo da autenticação DEV. Não habilita o transporte legado.
const DEV_AUTH_URL = "https://script.google.com/macros/s/AKfycbzgCfuZ0UO5HJljGW0L11O2ZfqS9SvI-38yvOwB_pp0Wt2Q3pU7nA_BCIUCE_00g0eVkA/exec";
const DEV_AUTH_STORAGE = "bigmais-dev:auth-token-v1";
const DEV_AUTH_ROTAS = Object.freeze(["login", "definirSenha", "sessaoAtual", "logout", "listarUsuarios", "emitirCodigoAcesso", "salvarUsuarioAdmin", "salvarPerfil", "excluirPerfil", "salvarLoja", "excluirLoja", "listarSolicitacoes", "buscarProduto", "criar", "editar", "atualizarStatus", "criarEstorno", "editarEstorno", "statusEstorno", "listarEntregadoresDev", "salvarEntregadorDev", "listarLancamentosDev", "salvarLancamentoDev", "editarLancamentoDev", "excluirLancamentoDev", "emitirCodigoMotoristaDev", "revogarMotoristaDev", "definirSenhaMotoristaDev", "loginMotoristaDev", "consultarMotoristaDev", "logoutMotoristaDev", "solicitarRedefinicaoDev", "listarRedefinicoesDev", "encerrarRedefinicaoDev", "confirmarComunicacaoTeste", "fecharCompetenciaDev", "listarNomesMotoristasTesteDev", "consultarEntregasSimuladasDev"]);
const devAuthTokenValido = v => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const devAuthSenhaValida = v => typeof v === "string" && Array.from(v).length >= 12 && new TextEncoder().encode(v).length <= 256;
async function devAuthPost(payload) {
  if (!payload || !DEV_AUTH_ROTAS.includes(payload.acao)) throw Error("Operação indisponível nesta etapa.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const r = await fetch(DEV_AUTH_URL, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(payload), mode:"cors", credentials:"omit", redirect:"follow", cache:"no-store", referrerPolicy:"no-referrer", signal:controller.signal});
    if (!r.ok || !/^application\/json\b/i.test(r.headers.get("Content-Type") || "")) throw Error("Resposta indisponível");
    const d = await r.json();
    if (!d || typeof d.sucesso !== "boolean") throw Error("Resposta inválida");
    return d;
  } catch (_) {
    throw Error("Não foi possível comunicar com a API DEV. Confira a implantação e a conexão. Não repita automaticamente a operação.");
  } finally { clearTimeout(timer); }
}
function devAuthLimpar() {
  try { sessionStorage.removeItem(DEV_AUTH_STORAGE); } catch (_) {}
}
function devAuthLer() {
  try {
    const d = JSON.parse(sessionStorage.getItem(DEV_AUTH_STORAGE) || "null");
    if (d && devAuthTokenValido(d.token) && Date.parse(d.expiraEm) > Date.now()) return d;
  } catch (_) {}
  devAuthLimpar(); return null;
}
function devAuthGuardar(d) {
  if (!d || !devAuthTokenValido(d.token) || !(Date.parse(d.expiraEm) > Date.now())) throw Error("Sessão inválida ou relógio do dispositivo incorreto.");
  sessionStorage.setItem(DEV_AUTH_STORAGE, JSON.stringify({token:d.token, expiraEm:d.expiraEm}));
}
async function devAuthConsultar() {
  const s = devAuthLer(); if (!s) return null;
  const d = await devAuthPost({acao:"sessaoAtual", token:s.token});
  if (devAuthLer()?.token !== s.token) return null;
  if (!d.sucesso || !d.usuario || !d.permissoes || !Array.isArray(d.lojasAutorizadas)) {devAuthLimpar();return null;}
  return d;
}
async function devAuthSair() {
  const s = devAuthLer(); devAuthLimpar();
  if (!s) return false;
  try {return (await devAuthPost({acao:"logout",token:s.token})).sucesso === true;} catch (_) {return false;}
}

// A tela não persiste registros. O host mantém módulos abertos apenas em RAM.
function devAuthRetemTela() {
  try { return window.parent!==window && window.parent.devPortalRetencao(window)===true && !!devAuthLer(); }
  catch (_) {return false;}
}

function devAuthModuloVisivel() {
  if(document.hidden)return false;
  try {return window.parent===window||window.parent.devPortalVisivel(window)===true;}catch(_){return false;}
}
