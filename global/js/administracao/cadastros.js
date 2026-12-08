'use strict';

// Regras de cadastro e vínculo, independentes da interface e do transporte.

function portalConflitoFuncionario(funcionarios, cpfInformado, chapaInformada) {
  const cpf = cpfInformado.replace(/\D/g, '');
  const chapa = chapaInformada.trim().toUpperCase();
  const rows = funcionarios.filter((x) => x.entregador_id);
  const cp = cpf.length === 11
    ? rows.filter((x) => String(x.cpf || '').replace(/\D/g, '') === cpf)
    : [];
  const ch = chapa
    ? rows.filter((x) => String(x.chapa || '').trim().toUpperCase() === chapa)
    : [];
  if (cp.length === 1 && ch.every((x) => x.entregador_id === cp[0].entregador_id)) {
    return { row: cp[0], cpfConfirmado: true };
  }
  if (cp.length || ch.length) return { row: null, cpfConfirmado: false };
  return null;
}

function portalPodeReconhecerFuncionario(c, ctx, chapaInformada) {
  const a = c?.row;
  return !!(
    ctx?.importado?.conta_existente && c?.cpfConfirmado && a?.auth_id && a.chapa &&
    String(a.chapa).trim().toUpperCase() === chapaInformada.trim().toUpperCase()
  );
}

function portalNomeExibicaoFuncionario(nome) {
  const n = nome.trim().split(/\s+/).filter(Boolean);
  return n.length > 1 ? n[0] + ' ' + n[n.length - 1] : n[0] || '';
}

function portalResumoLojasFuncionario(r, dadosAcesso) {
  if (!r) return 'Sem acesso operacional vinculado.';
  if (r.perfil === 'admin') return 'Acesso global de administrador (todas as lojas).';
  const ids = [...new Set([r.loja_id, ...r.lojas_adicionais].filter(Boolean))];
  const total = dadosAcesso?.lojas.length || 0;
  const nomes = ids.map((id) => dadosAcesso?.lojas.find((l) => l.id === id)?.rotulo || 'Loja indisponível');
  return (r.ativo ? 'Lojas autorizadas' : 'Lojas configuradas (conta inativa)') +
    ': ' + ids.length + ' de ' + total + (nomes.length ? ' — ' + nomes.join(' · ') : '') + '.';
}

function portalValidarCadastros(rows, tipo) {
  if (
    !Array.isArray(rows) ||
    rows.some((r) =>
      !r || typeof r.id !== 'string' || typeof r.nome !== 'string' ||
      !/^[a-f0-9]{32}$/.test(r.revisao || '') ||
      (tipo === 'lojas' ? typeof r.numero !== 'string' : (r.chapa !== null && typeof r.chapa !== 'string'))
    ) ||
    new Set(rows.map((r) => r.id)).size !== rows.length
  ) {
    throw Error('Resposta de cadastros inválida. Confira o SQL 36.');
  }
  return rows;
}
