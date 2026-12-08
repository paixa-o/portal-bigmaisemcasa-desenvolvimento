'use strict';

// Política local de sessão. O servidor continua responsável pela autenticação
// e pela autorização; decodificar um JWT não verifica sua assinatura.
const PORTAL_JORNADA_MS = 12 * 60 * 60 * 1000;
const PORTAL_INATIVIDADE_MS = 60 * 60 * 1000;
const PORTAL_AVISO_SESSAO_MS = 5 * 60 * 1000;

function portalTokenTemFormatoJwt(t) {
  return typeof t === 'string' && t.length <= 12000 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t);
}

function portalTokenRenovacaoValido(t) {
  return typeof t === 'string' && t.length >= 8 && t.length <= 2048 && !/\s/.test(t);
}

function portalLerClaimsSemVerificar(t) {
  try {
    const p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4)));
  } catch {
    return null;
  }
}

function portalCalcularDadosToken(auth, now = Date.now()) {
  if (!portalTokenTemFormatoJwt(auth?.access_token) || !Number.isFinite(auth.expires_in) || auth.expires_in <= 0) {
    throw Error('Resposta de autenticação inválida.');
  }
  const exp = portalLerClaimsSemVerificar(auth.access_token)?.exp;
  const ms = Math.min(auth.expires_in * 1000, Number.isFinite(exp) ? exp * 1000 - now : Infinity, 8 * 60 * 60 * 1000) - 10000;
  if (ms <= 0) throw Error('Token indisponível.');
  return {
    token: auth.access_token,
    refresh: portalTokenRenovacaoValido(auth.refresh_token) ? auth.refresh_token : null,
    expira: Math.floor(now + ms),
    renovarEm: Math.floor(now + Math.max(1000, ms - Math.min(120000, ms / 4))),
  };
}

function portalPrazoSessao(v) {
  return Math.min(v.inicio + PORTAL_JORNADA_MS, v.atividade + PORTAL_INATIVIDADE_MS, v.refresh ? Infinity : v.expira);
}

function portalAssinaturaPermissoes(p) {
  return JSON.stringify([
    p?.perfil,
    !!p?.escopo_global,
    [...(p?.acoes || [])].sort(),
    (p?.lojas || []).map((l) => l.id + '|' + l.rotulo).sort(),
  ]);
}

function portalLerUidEventos(jwt) {
  try {
    const b = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const sub = JSON.parse(atob(b)).sub;
    return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sub) ? sub.toLowerCase() : null;
  } catch {
    return null;
  }
}


// Restauração local: dados do navegador não são prova de autenticação.
function portalRestaurarDadosSessao(raw, now, normalizarAba) {
  const v = JSON.parse(raw);
  if (
    !v ||
    !portalTokenTemFormatoJwt(v.token) ||
    typeof v.login !== 'string' ||
    !/^[a-z0-9][a-z0-9._@-]{0,119}$/.test(v.login) ||
    !['interno', 'entregador'].includes(v.tipo) ||
    !Number.isSafeInteger(v.expira) ||
    v.expira > now + 8 * 60 * 60 * 1000 ||
    !['home', 'sol', 'ent', 'ac', 'min', 'producao', 'horas', 'coletor'].includes(v.modulo)
  ) return null;

  const nova =
    portalTokenRenovacaoValido(v.refresh) &&
    Number.isSafeInteger(v.inicio) &&
    Number.isSafeInteger(v.atividade) &&
    Number.isSafeInteger(v.renovarEm) &&
    v.inicio <= v.atividade &&
    v.atividade <= now &&
    v.renovarEm <= v.expira;
  const s = {
    token: v.token,
    login: v.login,
    tipo: v.tipo,
    expira: v.expira,
    modulo: v.modulo,
    producaoAba: normalizarAba(v.producaoAba),
    refresh: nova ? v.refresh : null,
    inicio: nova ? v.inicio : now,
    atividade: nova ? v.atividade : now,
    renovarEm: nova ? v.renovarEm : v.expira,
  };
  return portalPrazoSessao(s) <= now ? null : s;
}

function portalModuloSessao(m) {
  return m === true
    ? 'ent'
    : m === false
      ? 'sol'
      : m === 'ac' || m === 'cad'
        ? 'ac'
        : ['min', 'producao', 'horas', 'coletor'].includes(m)
          ? m
          : 'home';
}

function portalIntervaloAvisoSessao(s, now, visibilidade, retry) {
  const fim = portalPrazoSessao(s);
  const proximo =
    s.refresh && visibilidade !== 'hidden'
      ? Math.min(
          s.renovarEm > now ? s.renovarEm : Math.max(now, retry),
          fim - PORTAL_AVISO_SESSAO_MS
        )
      : fim - PORTAL_AVISO_SESSAO_MS;
  return Math.max(0, Math.min(proximo, fim) - now);
}

function portalValidarRespostaRenovacao(s, d) {
  if (
    !d?.ok ||
    d.login !== s.login ||
    d.tipo !== s.tipo ||
    !portalTokenRenovacaoValido(d.refresh_token)
  ) throw Error('Resposta de renovação inválida.');
  const anterior = portalLerClaimsSemVerificar(s.token),
    novo = portalLerClaimsSemVerificar(d.access_token);
  if (
    !anterior?.sub ||
    !anterior.session_id ||
    novo?.sub !== anterior.sub ||
    novo?.session_id !== anterior.session_id
  ) {
    const e = Error('Identidade da sessão divergente. Entre novamente.');
    e.definitivo = true;
    throw e;
  }
  return portalCalcularDadosToken(d);
}
