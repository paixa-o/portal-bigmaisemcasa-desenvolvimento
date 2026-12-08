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
