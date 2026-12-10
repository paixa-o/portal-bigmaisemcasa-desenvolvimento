import { FINALIDADES, calcularJornada, formatarDuracaoJornada } from './validacoes.mjs';
import { ligarMascarasCadastro, moedaParaCadastro } from './mascaras-cadastro.mjs';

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
export function formularioCadastro(
  pessoa,
  lojas,
  esc,
  perfis = [],
  perfisDisponiveis = false,
  cargos = []
) {
  const p = pessoa;
  const input = (nome, rotulo, atributos = '') =>
    '<label>' +
    rotulo +
    '<input name="' +
    nome +
    '" value="' +
    esc(p[nome]) +
    '" ' +
    atributos +
    '></label>';
  const opcoes = lojas
    .map(
      (l) =>
        '<option value="' +
        esc(l.id) +
        '"' +
        (p.loja === l.id ? ' selected' : '') +
        '>' +
        esc(l.rotulo) +
        '</option>'
    )
    .join('');
  const adicionais = lojas
    .map(
      (l) =>
        '<label class="acCheck"><input type="checkbox" name="lojasAdicionais" value="' +
        esc(l.id) +
        '"' +
        ((p.lojasAdicionais || []).includes(l.id) ? ' checked' : '') +
        '> ' +
        esc(l.rotulo) +
        '</label>'
    )
    .join('');
  const finalidades = camposFinalidade
    .map(
      ([k, rotulo]) =>
        '<label class="acCheck"><input type="checkbox" name="' +
        k +
        '"' +
        (p[k] ? ' checked' : '') +
        '> ' +
        rotulo +
        '</label>'
    )
    .join('');
  const opcoesCargo =
    cargos
      .map(
        (c) =>
          '<option value="' +
          esc(c.nome) +
          '"' +
          (p.funcao === c.nome ? ' selected' : '') +
          '>' +
          esc(c.nome) +
          '</option>'
      )
      .join('') +
    (p.funcao && !cargos.some((c) => c.nome === p.funcao)
      ? '<option selected value="' +
        esc(p.funcao) +
        '">' +
        esc(p.funcao) +
        ' (cadastro de exemplo)</option>'
      : '');
  const opcoesPerfil = perfis
    .map(
      (perfil) =>
        '<option value="' +
        esc(perfil.id) +
        '"' +
        (p.perfilId === perfil.id ? ' selected' : '') +
        '>' +
        esc(perfil.nome) +
        '</option>'
    )
    .join('');
  return (
    '<form id="personForm"><nav class="func-central-nav actions" aria-label="Seções do cadastro">' +
    '<button type="button" data-cadastro-aba="dados" aria-pressed="true">Dados pessoais e funcionais</button>' +
    '<button type="button" class="sec" data-cadastro-aba="finalidades" aria-pressed="false">Finalidades e acessos</button></nav>' +
    '<div data-cadastro-painel="dados"><div class="fields">' +
    input('nome', 'Nome completo *', 'required maxlength="160"') +
    input('chapa', 'Chapa *', 'readonly required maxlength="40"') +
    input(
      'cpf',
      'CPF fictício *',
      'required inputmode="numeric" placeholder="000.000.000-00" maxlength="14" autocomplete="off"'
    ) +
    input(
      'telefone',
      'Telefone fictício (opcional)',
      'inputmode="tel" placeholder="(00) 00000-0000" maxlength="15" autocomplete="off"'
    ) +
    '<label>Cargo profissional *<select name="funcao" required><option value="">Selecione o cargo</option>' +
    opcoesCargo +
    '</select><small class="nota" id="cargoDescricaoDemo"></small></label>' +
    '<label>Loja principal *<select name="loja" required><option value="">Selecione</option>' +
    opcoes +
    '</select></label></div>' +
    '<fieldset class="escopo51"><legend>Lojas adicionais</legend><div class="lojas51">' +
    adicionais +
    '</div></fieldset>' +
    '<h3>Jornada de trabalho</h3><div class="fields">' +
    input('entrada', 'Entrada', 'type="time"') +
    input('almoco', 'Início do almoço', 'type="time"') +
    input('retorno', 'Retorno do almoço', 'type="time"') +
    input('saida', 'Saída', 'type="time"') +
    '</div>' +
    '<div class="colaboradores-jornada-resumo" aria-live="polite">' +
    '<div><span>Carga horária diária</span><strong id="jornadaLiquida">—</strong></div>' +
    '<div><span>Intervalo de almoço</span><strong id="jornadaAlmoco">—</strong></div>' +
    '<div><span>Período total</span><strong id="jornadaTotal">—</strong></div></div>' +
    '<p class="nota" id="jornadaNota">Informe os horários.</p></div>' +
    '<div data-cadastro-painel="finalidades" hidden><fieldset class="escopo51"><legend>Finalidades do cadastro</legend>' +
    '<p class="nota">Uma pessoa ativa precisa ter pelo menos uma finalidade. Nenhum acesso é concedido no sistema real.</p>' +
    '<div class="colaboradores-finalidades">' +
    finalidades +
    '</div></fieldset><div id="dadosAcessoDemo"><div class="fields">' +
    input('nomeExibicao', 'Nome de exibição', 'maxlength="160" autocomplete="off"') +
    input('login', 'Usuário de acesso fictício', 'maxlength="120" autocomplete="off"') +
    '</div>' +
    '<fieldset class="escopo51"><legend>Perfil de permissões</legend>' +
    '<label>Perfil operacional<select name="perfilId"><option value="">Sem perfil selecionado</option>' +
    opcoesPerfil +
    '</select></label><p class="nota">' +
    (perfisDisponiveis
      ? 'Selecione um perfil para visualizar as permissões previstas.'
      : 'Catálogo de perfis indisponível. Abra pelo portal com acesso administrativo.') +
    ' A seleção não concede acesso real.</p><div id="resumoPerfilDemo" class="colaboradores-resumo-perfil" aria-live="polite"></div></fieldset></div>' +
    '<div class="fields" id="tarifasDemo"><div id="tarifaMotoristaDemo">' +
    input('tarifaMotorista', 'Tarifa motorista (R$)', 'inputmode="decimal" placeholder="R$ 0,00"') +
    '</div><div id="tarifaAjudanteDemo">' +
    input('tarifaAjudante', 'Tarifa ajudante (R$)', 'inputmode="decimal" placeholder="R$ 0,00"') +
    '</div></div>' +
    '<label>Situação geral<select name="situacao"><option value="ativo"' +
    (p.ativo ? ' selected' : '') +
    '>Ativo</option><option value="inativo"' +
    (!p.ativo ? ' selected' : '') +
    '>Inativo</option></select></label>' +
    '<p class="nota">Para retirar apenas o vínculo com a equipe, desmarque Integra o quadro do setor. Inativar o cadastro geral suspende todas as finalidades na demonstração, sem apagar o histórico.</p></div>' +
    '<p id="cadastroMsg" role="status" aria-live="polite"></p><div class="dialogAcoes colaboradores-rodape-form">' +
    '<button class="sec" type="button" id="cancelarCadastro">Cancelar</button><button type="submit">Salvar demonstração</button></div></form>'
  );
}

export function ligarFormulario(form, perfis = [], cargos = []) {
  const mostrar = (aba) => {
    form.querySelectorAll('[data-cadastro-painel]').forEach((el) => {
      el.hidden = el.dataset.cadastroPainel !== aba;
    });
    form.querySelectorAll('[data-cadastro-aba]').forEach((el) => {
      const selecionado = el.dataset.cadastroAba === aba;
      el.setAttribute('aria-pressed', String(selecionado));
      el.classList.toggle('sec', !selecionado);
    });
  };
  form.querySelectorAll('[data-cadastro-aba]').forEach((el) => {
    el.onclick = () => mostrar(el.dataset.cadastroAba);
  });
  const sincronizar = () => {
    const cargo = cargos.find((c) => c.nome === form.elements.funcao.value);
    form.querySelector('#cargoDescricaoDemo').textContent = cargo
      ? cargo.descricao || 'Descrição ainda não cadastrada.'
      : form.elements.funcao.value
        ? 'Cargo fictício anterior.'
        : 'Selecione um cargo cadastrado na administração.';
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
    form.querySelector('#tarifasDemo').hidden =
      !form.elements.motorista.checked && !form.elements.ajudante.checked;
    const perfil = perfis.find((p) => p.id === form.elements.perfilId.value);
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
  function atualizarJornada() {
    const dados = Object.fromEntries(
      ['entrada', 'almoco', 'retorno', 'saida'].map((k) => [k, form.elements[k].value])
    );
    const saidas = { jornadaLiquida: 'liquida', jornadaAlmoco: 'intervalo', jornadaTotal: 'total' };
    let resumo = null;
    let nota = 'Informe os horários.';
    try {
      resumo = calcularJornada(dados);
      if (resumo)
        nota = dados.almoco
          ? 'Carga horária sem o intervalo de almoço.'
          : 'Sem intervalo informado.';
    } catch {
      nota = 'Confira os horários para calcular a jornada.';
    }
    for (const [id, chave] of Object.entries(saidas)) {
      form.querySelector('#' + id).textContent = resumo
        ? formatarDuracaoJornada(resumo[chave])
        : '—';
    }
    form.querySelector('#jornadaNota').textContent = nota;
  }
  ligarMascarasCadastro(form);
  for (const nome of ['entrada', 'almoco', 'retorno', 'saida']) {
    form.elements[nome].addEventListener('input', atualizarJornada);
    form.elements[nome].addEventListener('change', atualizarJornada);
  }
  form.onchange = sincronizar;
  sincronizar();
  atualizarJornada();
  form.addEventListener(
    'invalid',
    (e) => {
      const painel = e.target.closest('[data-cadastro-painel]');
      if (painel) mostrar(painel.dataset.cadastroPainel);
    },
    true
  );
}

export function lerFormulario(form) {
  const f = new FormData(form);
  return {
    ...Object.fromEntries(f),
    tarifaMotorista: moedaParaCadastro(f.get('tarifaMotorista')),
    tarifaAjudante: moedaParaCadastro(f.get('tarifaAjudante')),
    ...Object.fromEntries(FINALIDADES.map((k) => [k, f.has(k)])),
    lojasAdicionais: f.getAll('lojasAdicionais'),
    ativo: f.get('situacao') === 'ativo',
  };
}
