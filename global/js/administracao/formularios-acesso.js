'use strict';

// Regras dos controles administrativos. Os três formulários mantêm suas
// diferenças de precedência, permissões herdadas e campos obrigatórios.

function portalPermissoesSelecionadas(prefix, obter, chaves) {
  return chaves.filter((k) => obter(prefix + k)?.checked);
}

function portalRegrasFormularioContaExistente(obter, admin, edit, chaves, protegidas, entregas, adminKeys, conceder) {
  const prefix = 'acP_';
  for (const k of chaves) {
    const el = obter(prefix + k);
    if (admin) el.checked = true;
    else if (protegidas.includes(k)) el.checked = false;
    el.disabled = admin || protegidas.includes(k) || !edit || !conceder(k);
  }
  portalDependenciasSolicitacoes(prefix, admin, obter);
  portalDependenciasCadastros(prefix, admin, obter);
  if (!admin && entregas.some((k) => obter(prefix + k).checked)) {
    obter(prefix + 'consultar_entregas').checked = true;
  }
  obter(prefix + 'consultar_entregas').disabled = admin || entregas.some((k) => obter(prefix + k).checked);
  portalDependenciasAdministrativas(prefix, admin, obter, adminKeys, conceder);
  for (const k of chaves) {
    if (!edit || !conceder(k)) obter(prefix + k).disabled = true;
  }
}

function portalRegrasFormularioPerfil(obter, chaves, entregas, adminKeys, conceder) {
  const prefix = 'modP_';
  portalDependenciasCadastros(prefix, false, obter);
  portalDependenciasSolicitacoes(prefix, false, obter);
  const dependent = entregas.some((k) => obter(prefix + k)?.checked);
  const ent = obter(prefix + 'consultar_entregas');
  if (ent) {
    if (dependent) ent.checked = true;
    ent.disabled = dependent;
  }
  portalDependenciasAdministrativas(prefix, false, obter, adminKeys, conceder);
  for (const k of chaves) {
    const e = obter(prefix + k);
    if (e && !conceder(k)) e.disabled = true;
  }
}

function portalRegrasFormularioNovaConta(obter, modelo, chaves, protegidas, entregas, adminKeys, conceder) {
  const prefix = 'novoP7_';
  for (const k of chaves) {
    const cb = obter(prefix + k);
    if (!cb) continue;
    cb.disabled = protegidas.includes(k) || !conceder(k) || !!modelo?.acoes.includes(k);
    if (modelo?.acoes.includes(k)) cb.checked = true;
    cb.closest('label').classList.toggle('permissao-base-dev7', !!modelo?.acoes.includes(k));
  }
  portalDependenciasSolicitacoes(prefix, false, obter);
  portalDependenciasCadastros(prefix, false, obter);
  portalDependenciasAdministrativas(prefix, false, obter, adminKeys, conceder);
  if (entregas.some((k) => obter(prefix + k)?.checked)) {
    const cb = obter(prefix + 'consultar_entregas');
    if (cb) {
      cb.checked = true;
      cb.disabled = true;
    }
  }
  // As dependências não podem desbloquear permissões herdadas do perfil.
  for (const k of chaves) {
    const cb = obter(prefix + k);
    if (cb && (protegidas.includes(k) || !conceder(k) || modelo?.acoes.includes(k))) cb.disabled = true;
  }
}

// Contrato de gravação e mensagens do formulário de acesso existente.
function portalDadosContaAcesso(ctx, obter, selecionar) {
  const tipo = obter('acTipo18').value,
    perfil = obter('acPerfil').value,
    acoes = tipo === 'individual' ? [] : selecionar(),
    loja = perfil === 'admin' ? null : obter('acLoja').value,
    nome = obter('acNome').value.trim();
  if (!nome || (!loja && perfil !== 'admin'))
    throw Error('Informe nome, perfil e loja autorizada.');
  if (tipo === 'operacional' && !acoes.length)
    throw Error('Selecione pelo menos uma permissão operacional.');
  if (tipo === 'individual' && perfil === 'admin')
    throw Error('Altere primeiro o perfil administrativo protegido.');
  return {
    p_auth_id: obter('acConta').value,
    p_revisao: ctx.row?.revisao ?? null,
    p_nome: ctx.row?.nome ?? nome,
    p_perfil: perfil,
    p_loja_id: loja,
    p_acoes: acoes,
    p_ativo: tipo !== 'individual' && obter('acAtivo').value === 'true',
    p_modelo_id: tipo !== 'operacional' ? null : (ctx.modelo?.id ?? null),
    p_revisao_modelo: tipo !== 'operacional' ? null : (ctx.modelo?.revisao ?? null),
    p_tipo_acesso: tipo,
  };
}

function portalMensagemErroAcesso(e) {
  return (
    {
      42501: 'Operação não autorizada.',
      22023: 'Dados ou dependências de permissões inválidos.',
      40001: 'Acesso alterado. Feche e atualize a lista.',
      23514: 'Alteração bloqueada para proteger o administrador.',
    }[e.code] ||
    e.message ||
    'Não foi possível confirmar a operação.'
  );
}

// Prévia das alterações de permissões antes de aplicar um perfil.
function portalPreviaPermissoesPerfil(m, target, grupos) {
  return [
    ['Adicionar', m.acoes.filter((x) => !target.acoes.includes(x))],
    ['Remover', target.acoes.filter((x) => !m.acoes.includes(x))],
  ].map(([label, arr]) =>
    label + ': ' +
    (arr.map((k) => grupos.flatMap((g) => g[1]).find((x) => x[0] === k)?.[1] || k).join(', ') ||
      'nenhuma')
  );
}
