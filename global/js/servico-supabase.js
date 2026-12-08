'use strict';

// Transporte HTTP do portal. O controlador fornece as credenciais atuais em
// cada chamada; este serviço não armazena tokens, não repete gravações e não
// decide permissões. A autorização é responsabilidade do servidor.
const PORTAL_MENSAGENS_API = Object.freeze({
  "Chapa ou CPF ja cadastrado": "Chapa ou CPF já cadastrado em outro funcionário. Confira os dados.",
  "Chapa ja usada como login": "Esta chapa já está vinculada a um login. Confira o cadastro existente.",
  "Usuario ja utilizado": "Este usuário já está em uso. Confira a conta existente.",
  "Funcionario indisponivel ou cadastro alterado": "Funcionário já vinculado ou alterado. Atualize a lista.",
  "Devolucao vinculada a estorno: edicao e reabertura bloqueadas": "DEV vinculada a EST: edição e reabertura bloqueadas.",
  "Nome completo diverge do cadastro importado": "O nome completo não corresponde ao nome do cadastro importado. Confira a identidade.",
  "Cargo diverge do cadastro importado": "O cargo precisa corresponder ao cadastro importado.",
  "Lojas divergem do cadastro importado": "Selecione as lojas originais do cadastro importado.",
  "Selecione permissoes para o usuario importado": "Selecione o perfil e as permissões do usuário importado.",
  "Vinculo importado nao autorizado": "A ativação deste cadastro importado exige autorização administrativa e ausência de vínculo anterior.",
  "Cadastro de origem divergente": "O cadastro antigo contém divergências. Confira o vínculo antes de ativar.",
  "Nome de exibicao alterado. Atualize a lista": "O nome de exibição foi alterado por outro usuário. Atualize a lista.",
  "Nome de exibicao exige acesso operacional": "O nome de exibição é utilizado apenas nas contas operacionais.",
  "Texto de cadastro invalido": "Confira os nomes e demais textos obrigatórios do cadastro."
});

async function portalEnviarRest({ base, chave, token, path, body, auth = false }) {
  const headers = { apikey: chave, 'Content-Type': 'application/json' };
  if (auth) headers.Authorization = 'Bearer ' + token;
  if (path.startsWith('/rest/')) {
    headers['Content-Profile'] = 'public';
    headers['Accept-Profile'] = 'public';
  }
  const start = performance.now();
  let response;
  try {
    response = await fetch(base + path, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new Error('Não foi possível comunicar com o Supabase. Confira a rede e tente novamente.');
  }
  let data = null;
  try {
    data = await response.json();
  } catch {}
  if (!response.ok) {
    const e = new Error('API retornou HTTP ' + response.status + '. Confira a configuração ou suas permissões.');
    e.status = response.status;
    e.code = typeof data?.code === 'string' ? data.code : null;
    if (Object.hasOwn(PORTAL_MENSAGENS_API, data?.message)) e.message = PORTAL_MENSAGENS_API[data.message];
    if (response.status === 429) e.message = 'Limite temporário de requisições. Tente novamente mais tarde.';
    throw e;
  }
  return { data, ms: Math.round(performance.now() - start) };
}

const PORTAL_ENDPOINTS_EDGE = Object.freeze({
  entrarUsuarioExperimental: 'bigmais-autenticacao',
  concluirPortalExperimental: 'bigmais-portal',
  baixarPortalExperimental: 'bigmais-portal',
  criarUsuarioExperimental: 'bigmais-primeiro-acesso',
  ativarFuncionarioExperimental: 'bigmais-primeiro-acesso',
  reemitirAtivacaoExperimental: 'bigmais-primeiro-acesso',
});

async function portalEnviarEdge({ base, chave, op, payload }) {
  const { token: jwt, ...dados } = payload;
  const headers = { apikey: chave, 'Content-Type': 'application/json' };
  if (jwt) headers.Authorization = 'Bearer ' + jwt;
  const endpoint = Object.hasOwn(PORTAL_ENDPOINTS_EDGE, op) ? PORTAL_ENDPOINTS_EDGE[op] : null;
  if (!endpoint) throw Error('Operação de conta ainda não liberada nesta preparação.');
  let resp;
  try {
    resp = await fetch(base + '/functions/v1/' + endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ op, dados }),
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(90000),
    });
  } catch {
    throw Error('Não foi possível comunicar com o Supabase. Confira a conexão. Não repita gravações sem verificar o resultado.');
  }
  const r = await resp.json().catch(() => null);
  if (op === 'entrarUsuarioExperimental' && resp.status === 401) {
    throw Error('Usuário ou senha inválidos. Confira os dados e se o navegador está usando uma senha antiga. Se necessário, solicite recuperação.');
  }
  if (op === 'entrarUsuarioExperimental' && resp.status === 429) {
    throw Error('Muitas tentativas. Aguarde um momento antes de tentar novamente.');
  }
  if (!resp.ok || !r || typeof r.ok !== 'boolean') {
    throw Error('Resposta do servidor não confirmada (HTTP ' + resp.status + ').');
  }
  return r;
}
