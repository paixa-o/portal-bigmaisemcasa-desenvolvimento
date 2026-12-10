import { abrirColetor } from '../producao/coletor-ui.mjs?v=27-contraste';
import { criarOffline } from './offline.mjs?v=8';
const BASE = 'https://lnvasplogizmwksncqhs.supabase.co',
  KEY = 'sb_publishable_G0evilg_wK4-Plt52KQYtA_BJ-PbVgk',
  $ = (id) => document.getElementById(id);
const TTL = 12 * 60 * 60 * 1000,
  INATIVO = 60 * 60 * 1000;
let offline = null;
let sessao = null,
  fechar = null,
  geracao = 0,
  ocupado = false,
  renovando = null,
  install = null,
  timer = null;
const msg = (t) => {
  $('status').textContent = t;
};
const jwt = (t) =>
  typeof t === 'string' &&
  t.length <= 12000 &&
  /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(t);
function claims(t) {
  try {
    const p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4)));
  } catch {
    return null;
  }
}
function authDados(d, login, anterior = null) {
  const c = claims(d?.access_token);
  if (
    d?.ok !== true ||
    d.login !== login ||
    !['interno', 'entregador'].includes(d.tipo) ||
    !jwt(d.access_token) ||
    c?.role !== 'authenticated' ||
    !c.sub ||
    !c.session_id ||
    !Number.isFinite(c.exp) ||
    !Number.isFinite(d.expires_in) ||
    d.expires_in <= 0 ||
    typeof d.refresh_token !== 'string' ||
    d.refresh_token.length < 8 ||
    d.refresh_token.length > 2048 ||
    /\s/.test(d.refresh_token)
  )
    throw Error('Identidade não confirmada.');
  if (
    anterior &&
    (anterior.tipo !== d.tipo ||
      claims(anterior.token)?.sub !== c.sub ||
      claims(anterior.token)?.session_id !== c.session_id)
  )
    throw Error('Identidade da sessão divergente.');
  const expira = Math.min(c.exp * 1000, Date.now() + d.expires_in * 1000) - 10000;
  if (expira <= Date.now()) throw Error('Sessão indisponível.');
  return { token: d.access_token, refresh: d.refresh_token, expira, login, tipo: d.tipo };
}
async function api(path, body, token, signal) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const r = await fetch(BASE + path, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: signal || AbortSignal.timeout(30000),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || d.ok !== true) {
    const e = Error(
      r.status === 429
        ? 'Muitas tentativas. Tente novamente mais tarde.'
        : d?.mensagem || 'Operação não confirmada.'
    );
    e.status = r.status;
    throw e;
  }
  return d;
}
function prazo(s) {
  return Math.min(s.inicio + TTL, s.atividade + INATIVO);
}
function encerrar(texto = 'Sessão encerrada.', revogar = true) {
  const anterior = sessao;
  geracao++;
  sessao = null;
  renovando = null;
  clearTimeout(timer);
  fechar?.();
  fechar = null;
  offline?.fechar();
  offline = null;
  $('conexao').hidden = true;
  $('tarefas').replaceChildren();
  $('tarefas').hidden = true;
  $('sair').hidden = true;
  $('acesso').hidden = false;
  $('senha').value = '';
  msg(texto);
  if (revogar && anterior?.token)
    fetch(BASE + '/auth/v1/logout?scope=local', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + anterior.token },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    }).catch(() => {});
}
function agendar() {
  clearTimeout(timer);
  if (sessao)
    timer = setTimeout(
      () => {
        if (sessao && Date.now() >= prazo(sessao))
          encerrar('Sessão encerrada por segurança. Entre novamente.');
        else agendar();
      },
      Math.max(1000, prazo(sessao) - Date.now())
    );
}
async function tokenAtual(s, g) {
  if (sessao !== s || g !== geracao || Date.now() >= prazo(s)) {
    if (sessao === s) encerrar('Sessão expirada. Entre novamente.');
    throw Error('Sessão indisponível.');
  }
  if (s.expira > Date.now() + 60000) return s.token;
  if (!renovando) {
    const tarefa = (async () => {
      try {
        const d = await api('/functions/v1/bigmais-autenticacao', {
          op: 'renovarSessaoPortal',
          dados: { login: s.login, tipo: s.tipo, refresh_token: s.refresh },
        });
        if (sessao !== s || g !== geracao) throw Error('Sessão encerrada.');
        Object.assign(s, authDados(d, s.login, s));
        return s.token;
      } catch (e) {
        if (sessao === s && [400, 401, 403].includes(e.status))
          encerrar('Sessão indisponível. Entre novamente.');
        throw e;
      }
    })();
    renovando = tarefa;
    tarefa
      .finally(() => {
        if (renovando === tarefa) renovando = null;
      })
      .catch(() => {});
  }
  return renovando;
}
// Só a navegação de retorno é guardada; código, senha e tokens nunca são persistidos.
const marcarRetornoColetor = () => {
  try {
    sessionStorage.setItem('bigmais:retorno-coletor', String(Date.now()));
  } catch {}
};
function mostrarAtivacaoColetor(abrir) {
  $('login').hidden = abrir;
  $('primeiroAcesso').hidden = abrir;
  $('ativacao').hidden = !abrir;
  $('ativacaoCodigo').value = '';
  if (abrir) {
    $('ativacaoUsuario').value = $('usuario').value;
    $('senha').value = '';
    ($('ativacaoUsuario').value ? $('ativacaoCodigo') : $('ativacaoUsuario')).focus();
  } else {
    $('usuario').value = $('ativacaoUsuario').value;
    $('ativacaoUsuario').value = '';
    $('usuario').focus();
  }
}
$('primeiroAcesso').addEventListener('click', () => {
  if (!ocupado && !sessao) {
    msg('');
    mostrarAtivacaoColetor(true);
  }
});
$('ativacaoVoltar').addEventListener('click', () => {
  if (!ocupado) {
    msg('');
    mostrarAtivacaoColetor(false);
  }
});
$('recuperarColetor').addEventListener('click', marcarRetornoColetor);
$('ativacao').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (ocupado || sessao) return;
  const login = $('ativacaoUsuario').value.trim().toLowerCase();
  const codigo = $('ativacaoCodigo').value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._@-]{0,119}$/.test(login) || !/^[a-f0-9]{32}$/.test(codigo)) {
    msg('Confira o usuário e bipe novamente o código completo.');
    return;
  }
  const callback = new URL('../recuperar-senha.html', location.href);
  if (
    callback.href !==
    'https://paixa-o.github.io/portal-bigmaisemcasa-desenvolvimento/recuperar-senha.html'
  ) {
    msg('Primeiro acesso disponível no coletor de desenvolvimento publicado.');
    return;
  }
  ocupado = true;
  $('ativacaoContinuar').disabled = true;
  $('ativacaoCodigo').value = '';
  msg('Validando autorização…');
  try {
    const d = await api('/functions/v1/bigmais-primeiro-acesso', {
      op: 'ativarFuncionarioExperimental',
      dados: { login, codigo },
    });
    const link = new URL(d.link);
    const hash = link.searchParams.get('token') || '';
    if (
      link.origin !== BASE ||
      link.pathname !== '/auth/v1/verify' ||
      link.searchParams.get('type') !== 'recovery' ||
      link.searchParams.get('redirect_to') !== callback.href ||
      !/^[A-Za-z0-9_-]{16,512}$/.test(hash) ||
      link.username ||
      link.password ||
      link.hash
    )
      throw Error('Autorização não confirmada. Solicite outro código ao responsável.');
    marcarRetornoColetor();
    callback.hash = 'bigmais_recovery=' + encodeURIComponent(hash);
    location.replace(callback.href);
  } catch (e) {
    msg(e.message || 'Ativação não confirmada.');
    $('ativacaoCodigo').focus();
  } finally {
    ocupado = false;
    $('ativacaoContinuar').disabled = false;
  }
});
$('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (ocupado || sessao) return;
  const login = $('usuario').value.trim().toLowerCase();
  let senha = $('senha').value;
  $('senha').value = '';
  if (!/^[a-z0-9][a-z0-9._@-]{0,119}$/.test(login)) {
    msg('Informe um usuário válido.');
    return;
  }
  ocupado = true;
  $('entrar').disabled = true;
  msg('Autenticando…');
  try {
    const d = await api('/functions/v1/bigmais-autenticacao', {
      op: 'entrarUsuarioExperimental',
      dados: { login, senha, renovacao: true },
    });
    senha = '';
    const now = Date.now(),
      s = { ...authDados(d, login), inicio: now, atividade: now };
    sessao = s;
    const g = ++geracao;
    $('acesso').hidden = true;
    $('tarefas').hidden = false;
    $('sair').hidden = false;
    msg('');
    agendar();
    const atual = () => sessao === s && g === geracao;
    const remoto = async (op, dados, signal) => {
      const t = await tokenAtual(s, g);
      if (!atual()) throw Error('Sessão indisponível.');
      let r;
      try {
        r = await api('/functions/v1/bigmais-producao-dev', { op, dados }, t, signal);
      } catch (e) {
        if (atual() && op === 'coletor_listar' && [401, 403].includes(e.status)) {
          const m =
            'Acesso ao coletor não autorizado. Solicite a habilitação à gestão. Registros locais preservados.';
          encerrar(m);
          throw Error(m);
        }
        throw e;
      }
      if (!atual() || r.homologacao !== true) throw Error('Operação não confirmada.');
      return r;
    };
    const acesso = await remoto('coletor_listar', {}, AbortSignal.timeout(10000));
    if (acesso.modo !== 'DEPARTAMENTOS' || !Array.isArray(acesso.itens))
      throw Error('Acesso ao coletor não confirmado.');
    let atualizarLocal = null;
    if (!navigator.locks || !globalThis.indexedDB) {
      const c = $('conexao');
      c.hidden = false;
      c.classList.add('pendente');
      c.textContent =
        'Este navegador não suporta armazenamento offline seguro. Separação disponível somente com internet.';
      fechar = abrirColetor({ host: $('tarefas'), atual, request: remoto });
      return;
    }
    offline = await criarOffline({
      uid: claims(s.token).sub,
      remoto,
      atual,
      notificar: (e) => {
        if (!atual()) return;
        const c = $('conexao');
        c.hidden = false;
        c.textContent =
          (e.erro || (!e.rede ? 'Sem conexão' : e.sync ? 'Sincronizando…' : 'Conectado')) +
          ' · ' +
          e.pendentes +
          ' registro(s) aguardando envio';
        c.classList.toggle('pendente', !e.rede || !!e.pendentes || !!e.erro);
        if (e.itens) atualizarLocal?.(e.itens);
      },
    });
    if (!atual()) {
      offline.fechar();
      offline = null;
      return;
    }
    fechar = abrirColetor({
      host: $('tarefas'),
      atual,
      request: offline.request,
      receberAtualizacao: (f) => (atualizarLocal = f),
      modoOffline: true,
    });
  } catch (e) {
    encerrar(e.message || 'Não foi possível entrar.', !!sessao);
  } finally {
    senha = '';
    ocupado = false;
    $('entrar').disabled = false;
  }
});
$('sair').addEventListener('click', () => {
  if (
    offline?.pendentes() &&
    !window.confirm(
      'Há registros aguardando envio. Eles ficam no equipamento; entre novamente com o mesmo usuário e internet para sincronizar. Sair?'
    )
  )
    return;
  encerrar();
});
for (const tipo of ['pointerdown', 'keydown', 'input'])
  document.addEventListener(
    tipo,
    (e) => {
      if (e.isTrusted && sessao) {
        if (Date.now() >= prazo(sessao)) {
          encerrar('Sessão expirada. Entre novamente.');
          return;
        }
        sessao.atividade = Date.now();
        agendar();
      }
    },
    { passive: true }
  );
document.addEventListener('visibilitychange', () => {
  if (sessao && Date.now() >= prazo(sessao)) encerrar('Sessão expirada. Entre novamente.');
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  install = e;
  $('instalar').hidden = false;
});
$('instalar').addEventListener('click', async () => {
  if (!install) return;
  const p = install;
  install = null;
  $('instalar').hidden = true;
  try {
    await p.prompt();
  } catch {}
});
window.addEventListener('appinstalled', () => {
  $('instalar').hidden = true;
  install = null;
});
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
