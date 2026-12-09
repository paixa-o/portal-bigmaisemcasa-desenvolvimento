import { FINALIDADES } from './validacoes.mjs';

const camposFinalidade = [
  ['setor', 'Integra o quadro do setor'],
  ['usuario', 'Acesso operacional ao portal'],
  ['consulta', 'Consulta individual'],
  ['motorista', 'Atuação como motorista'],
  ['ajudante', 'Atuação como ajudante'],
  ['separacao', 'Separação de pedidos'],
];

// Mesmo conjunto de campos pessoais e funcionais da administração de usuários.
// Perfis reais e criação de contas continuam sob responsabilidade do módulo de usuários.
export function formularioCadastro(pessoa, lojas, esc, perfis = [], perfisDisponiveis = false) {
  const p = pessoa;
  const input = (nome, rotulo, atributos = '') =>
    '<label>' + rotulo + '<input name="' + nome + '" value="' + esc(p[nome]) + '" ' + atributos + '></label>';
  const opcoes = lojas.map(l => '<option value="' + esc(l.id) + '"' +
    (p.loja === l.id ? ' selected' : '') + '>' + esc(l.rotulo) + '</option>').join('');
  const adicionais = lojas.map(l => '<label class="acCheck"><input type="checkbox" name="lojasAdicionais" value="' +
    esc(l.id) + '"' + ((p.lojasAdicionais || []).includes(l.id) ? ' checked' : '') + '> ' + esc(l.rotulo) + '</label>').join('');
  const finalidades = camposFinalidade.map(([k, rotulo]) =>
    '<label class="acCheck"><input type="checkbox" name="' + k + '"' + (p[k] ? ' checked' : '') + '> ' + rotulo + '</label>').join('');
  const opcoesPerfil = perfis.map(perfil => '<option value="' + esc(perfil.id) + '"' +
    (p.perfilId === perfil.id ? ' selected' : '') + '>' + esc(perfil.nome) + '</option>').join('');
  return '<form id="personForm"><nav class="func-central-nav actions" aria-label="Seções do cadastro">' +
    '<button type="button" data-cadastro-aba="dados" aria-pressed="true">Dados pessoais e funcionais</button>' +
    '<button type="button" class="sec" data-cadastro-aba="finalidades" aria-pressed="false">Finalidades e acessos</button></nav>' +
    '<div data-cadastro-painel="dados"><div class="fields">' +
    input('nome', 'Nome completo *', 'required maxlength="160"') +
    input('chapa', 'Chapa *', 'readonly required maxlength="40"') +
    input('cpf', 'CPF fictício *', 'required inputmode="numeric" maxlength="18" autocomplete="off"') +
    input('telefone', 'Telefone fictício (opcional)', 'inputmode="tel" maxlength="15" autocomplete="off"') +
    input('funcao', 'Cargo profissional *', 'required maxlength="120"') +
    '<label>Loja principal *<select name="loja" required><option value="">Selecione</option>' + opcoes + '</select></label></div>' +
    '<fieldset class="escopo51"><legend>Lojas adicionais</legend><div class="lojas51">' + adicionais + '</div></fieldset>' +
    '<h3>Jornada de trabalho</h3><div class="fields">' +
    input('entrada', 'Entrada', 'type="time"') + input('almoco', 'Início do almoço', 'type="time"') +
    input('retorno', 'Retorno do almoço', 'type="time"') + input('saida', 'Saída', 'type="time"') + '</div></div>' +
    '<div data-cadastro-painel="finalidades" hidden><fieldset class="escopo51"><legend>Finalidades do cadastro</legend>' +
    '<p class="nota">Uma pessoa ativa precisa ter pelo menos uma finalidade. Nenhum acesso é concedido no sistema real.</p>' +
    '<div class="colaboradores-finalidades">' + finalidades + '</div></fieldset><div id="dadosAcessoDemo"><div class="fields">' +
    input('nomeExibicao', 'Nome de exibição', 'maxlength="160" autocomplete="off"') +
    input('login', 'Usuário de acesso fictício', 'maxlength="120" autocomplete="off"') + '</div>' +
    '<fieldset class="escopo51"><legend>Perfil de permissões</legend>' +
    '<label>Perfil operacional<select name="perfilId"><option value="">Sem perfil selecionado</option>' +
    opcoesPerfil + '</select></label><p class="nota">' +
    (perfisDisponiveis ? 'Selecione um perfil para visualizar as permissões previstas.' :
      'Catálogo de perfis indisponível. Abra pelo portal com acesso administrativo.') +
    ' A seleção não concede acesso real.</p><div id="resumoPerfilDemo" class="colaboradores-resumo-perfil" aria-live="polite"></div></fieldset></div>' +
    '<div class="fields" id="tarifasDemo"><div id="tarifaMotoristaDemo">' +
    input('tarifaMotorista', 'Tarifa motorista (R$)', 'inputmode="decimal"') + '</div><div id="tarifaAjudanteDemo">' +
    input('tarifaAjudante', 'Tarifa ajudante (R$)', 'inputmode="decimal"') + '</div></div>' +
    '<label>Situação geral<select name="situacao"><option value="ativo"' + (p.ativo ? ' selected' : '') +
    '>Ativo</option><option value="inativo"' + (!p.ativo ? ' selected' : '') + '>Inativo</option></select></label>' +
    '<p class="nota">Para retirar apenas o vínculo com a equipe, desmarque Integra o quadro do setor. Inativar o cadastro geral suspende todas as finalidades na demonstração, sem apagar o histórico.</p></div>' +
    '<p id="cadastroMsg" role="status" aria-live="polite"></p><div class="dialogAcoes colaboradores-rodape-form">' +
    '<button class="sec" type="button" id="cancelarCadastro">Cancelar</button><button type="submit">Salvar demonstração</button></div></form>';
}

export function ligarFormulario(form, perfis = []) {
  const mostrar = aba => {
    form.querySelectorAll('[data-cadastro-painel]').forEach(el => { el.hidden = el.dataset.cadastroPainel !== aba; });
    form.querySelectorAll('[data-cadastro-aba]').forEach(el => {
      const selecionado = el.dataset.cadastroAba === aba;
      el.setAttribute('aria-pressed', String(selecionado));
      el.classList.toggle('sec', !selecionado);
    });
  };
  form.querySelectorAll('[data-cadastro-aba]').forEach(el => { el.onclick = () => mostrar(el.dataset.cadastroAba); });
  const sincronizar = () => {
    const principal = form.elements.loja.value;
    for (const el of form.querySelectorAll('[name="lojasAdicionais"]')) {
      if (el.value === principal) el.checked = false;
      el.disabled = el.value === principal;
    }
    form.elements.tarifaMotorista.disabled = !form.elements.motorista.checked;
    form.elements.tarifaAjudante.disabled = !form.elements.ajudante.checked;
    form.querySelector('#dadosAcessoDemo').hidden = !form.elements.usuario.checked;
    form.elements.perfilId.disabled = !form.elements.usuario.checked;
    form.querySelector('#tarifaMotoristaDemo').hidden = !form.elements.motorista.checked;
    form.querySelector('#tarifaAjudanteDemo').hidden = !form.elements.ajudante.checked;
    form.querySelector('#tarifasDemo').hidden = !form.elements.motorista.checked && !form.elements.ajudante.checked;
    const perfil = perfis.find(p => p.id === form.elements.perfilId.value);
    const resumo = form.querySelector('#resumoPerfilDemo');
    resumo.replaceChildren();
    if (!perfil || !perfil.acoes.length) {
      resumo.textContent = 'Nenhuma permissão operacional prevista.';
    } else {
      const lista = document.createElement('ul');
      for (const acao of perfil.acoes) {
        const item = document.createElement('li');
        item.textContent = acao;
        lista.append(item);
      }
      resumo.append(lista);
    }
  };
  form.onchange = sincronizar;
  sincronizar();
  form.addEventListener('invalid', e => {
    const painel = e.target.closest('[data-cadastro-painel]');
    if (painel) mostrar(painel.dataset.cadastroPainel);
  }, true);
}

export function lerFormulario(form) {
  const f = new FormData(form);
  return {
    ...Object.fromEntries(f),
    ...Object.fromEntries(FINALIDADES.map(k => [k, f.has(k)])),
    lojasAdicionais: f.getAll('lojasAdicionais'),
    ativo: f.get('situacao') === 'ativo',
  };
}
