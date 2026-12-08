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
