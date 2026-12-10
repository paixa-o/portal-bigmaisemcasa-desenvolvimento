'use strict';

// Interface da demonstração; nenhum dado real é consultado.

import { people, records } from './dados-demonstracao.mjs';
import {
  normalizarChapa,
  localizarPessoa,
  criarColaborador,
  salvarCadastro,
  alterarSituacao,
  possuiAtuacaoPortal,
  validarRegistro,
  formatarDataFuncional,
  categoriaRegistro,
  ordenarHistorico,
  TIPOS_EVENTO,
  TIPOS_OCORRENCIA,
  gruposRegistro,
} from './validacoes.mjs?v=11';
import { lerCatalogoLojas } from './catalogo-lojas.mjs';
import { intervaloInicial, montarAgenda } from './agenda-interna.mjs?v=11';
import { FREQUENCIAS, resumoRecorrencia } from './recorrencia.mjs?v=1';
import { formularioCadastro, ligarFormulario, lerFormulario } from './formulario-cadastro.mjs';

const catalogo = lerCatalogoLojas();
const lojas = catalogo.lojas;
const perfis = catalogo.perfis;
const cargos = catalogo.cargos;
const rotuloLoja = (id) => lojas.find((l) => l.id === id)?.rotulo || 'Loja de demonstração ' + id;
// Concilia apenas a loja dos exemplos fictícios, sem importar colaboradores reais.
for (const p of people) {
  const l = lojas.find(
    (l) => l.id === p.loja || Number(l.rotulo.match(/^Loja\s+(\d+)/i)?.[1]) === Number(p.loja)
  );
  if (l) p.loja = l.id;
}

const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
let tab = 'Colaboradores',
  query = '',
  store = '',
  status = 'ativos',
  vinculo = '';
const tabs = [
  'Colaboradores',
  'Registros e eventos',
  'Férias',
  'Folgas',
  'Agenda',
  'Pessoas cadastradas',
];
let filtrosAgenda = { ...intervaloInicial(), loja: '', tipo: '' };
function tags(p) {
  const vinculos = [
    ['setor', 'Equipe do setor'],
    ['usuario', 'Portal'],
    ['consulta', 'Consulta'],
    ['motorista', 'Motorista'],
    ['ajudante', 'Ajudante'],
    ['separacao', 'Separação'],
  ];
  const ativos = vinculos.filter(([chave]) => p[chave]);
  const perfil = p.usuario && perfis.find((m) => m.id === p.perfilId);
  const etiquetas = ativos.map(
    ([chave, nome]) =>
      '<span class="badge colaboradores-vinculo" data-vinculo="' +
      chave +
      '">' +
      esc(nome) +
      '</span>'
  );
  if (perfil)
    etiquetas.push(
      '<span class="badge colaboradores-vinculo" data-vinculo="perfil">' +
        esc(perfil.nome) +
        '</span>'
    );
  return (
    '<div class="colaboradores-vinculos">' +
    (etiquetas.join('') || '<span class="nota">Sem finalidade</span>') +
    '</div>'
  );
}
function render() {
  const team = people.filter((p) => p.setor);
  $('metrics').innerHTML = [
    ['Equipe ativa', team.filter((p) => p.ativo).length],
    ['Motoristas da equipe', team.filter((p) => p.motorista).length],
    [
      'Férias registradas',
      records.filter((r) => r.tipo === 'Férias' && team.some((p) => p.id === r.id)).length,
    ],
    [
      'Folgas registradas',
      records.filter((r) => r.tipo === 'Folga' && team.some((p) => p.id === r.id)).length,
    ],
  ]
    .map(([l, n]) => '<div class="painel"><span>' + l + '</span><strong>' + n + '</strong></div>')
    .join('');
  $('tabs').innerHTML = tabs
    .map(
      (t) =>
        '<button type="button" class="' +
        (t === tab ? '' : 'sec') +
        '" data-tab="' +
        t +
        '" aria-pressed="' +
        (t === tab) +
        '">' +
        t +
        '</button>'
    )
    .join('');
  $('titulo-lista').textContent = tab === 'Colaboradores' ? 'Colaboradores do setor' : tab;
  if (tab === 'Agenda') {
    renderAgenda();
    return;
  }
  const listing = tab === 'Colaboradores' || tab === 'Pessoas cadastradas';
  $('filters').innerHTML = listing
    ? '<label>Buscar nome ou chapa<input id="search" placeholder="Nome ou chapa"></label><label>Loja<select id="store"><option value="">Todas</option>' +
      lojas
        .map((l) => '<option value="' + esc(l.id) + '">' + esc(l.rotulo) + '</option>')
        .join('') +
      '</select></label><label>Situação<select id="status"><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="todos">Todos</option></select></label><label>Tipo de vínculo<select id="vinculo"><option value="">Todos</option><option value="setor">Colaborador</option><option value="usuario">Usuário do portal</option><option value="somente">Sem acesso operacional</option><option value="motorista">Motorista</option><option value="ajudante">Ajudante</option><option value="consulta">Consulta individual</option><option value="separacao">Separação</option></select></label><button class="primary" id="new">+ Novo colaborador</button>'
    : '<div class="actions colaboradores-acao-registro"><button id="record" type="button">+ Registrar ' +
      (tab === 'Férias' ? 'férias' : tab === 'Folgas' ? 'folga' : 'registro') +
      '</button></div>';
  if (listing) {
    $('search').value = query;
    $('store').value = store;
    $('status').value = status;
    $('vinculo').value = vinculo;
    $('vinculo').onchange = (e) => {
      vinculo = e.target.value;
      list();
    };
    $('search').oninput = (e) => {
      query = e.target.value;
      list();
    };
    $('store').onchange = (e) => {
      store = e.target.value;
      list();
    };
    $('status').onchange = (e) => {
      status = e.target.value;
      list();
    };
    $('new').onclick = newPerson;
    list();
  } else {
    $('record').onclick = () => recordForm();
    const rows = records.filter(
      (r) =>
        team.some((p) => p.id === r.id) &&
        (tab === 'Férias'
          ? r.tipo === 'Férias'
          : tab === 'Folgas'
            ? r.tipo === 'Folga'
            : !['Férias', 'Folga'].includes(r.tipo))
    );
    $('contagem').textContent = rows.length + ' registro(s)';
    $('content').innerHTML =
      '<div class="table-scroll"><table class="tabela-solicitacoes"><thead><tr><th>Colaborador</th><th>Tipo</th><th>Data</th><th>Até</th><th>Observação</th></tr></thead><tbody>' +
      rows
        .map(
          (r) =>
            '<tr><td>' +
            esc(people.find((p) => p.id === r.id).nome) +
            '</td><td>' +
            esc(r.tipo) +
            (r.titulo ? '<br><small>' + esc(r.titulo) + '</small>' : '') +
            '</td><td>' +
            esc(formatarDataFuncional(r.data)) +
            '</td><td>' +
            esc(formatarDataFuncional(r.fim)) +
            '</td><td>' +
            esc(r.obs) +
            '</td></tr>'
        )
        .join('') +
      '</tbody></table></div>' +
      (rows.length ? '' : '<p>Nenhum registro.</p>');
  }
}
function renderAgenda() {
  $('filters').innerHTML =
    '<label>Data inicial<input type="date" id="agendaInicio" required></label>' +
    '<label>Data final<input type="date" id="agendaFim" required></label>' +
    '<label>Loja<select id="agendaLoja"><option value="">Todas as lojas disponíveis</option>' +
    lojas.map((l) => '<option value="' + esc(l.id) + '">' + esc(l.rotulo) + '</option>').join('') +
    '</select></label><label>Categoria<select id="agendaTipo"><option value="">Todas</option>' +
    ['Férias', 'Folga', 'Evento'].map((t) => '<option>' + t + '</option>').join('') +
    '</select></label><button class="sec" id="agendaLimpar" type="button">Próximos 30 dias</button>';
  const campos = {
    agendaInicio: 'inicio',
    agendaFim: 'fim',
    agendaLoja: 'loja',
    agendaTipo: 'tipo',
  };
  for (const [id, chave] of Object.entries(campos)) {
    $(id).value = filtrosAgenda[chave];
    $(id).onchange = () => {
      filtrosAgenda[chave] = $(id).value;
      listarAgenda();
    };
  }
  $('agendaLimpar').onclick = () => {
    filtrosAgenda = { ...intervaloInicial(), loja: '', tipo: '' };
    renderAgenda();
  };
  listarAgenda();
}

function listarAgenda() {
  let itens;
  try {
    itens = montarAgenda(
      records,
      people,
      filtrosAgenda,
      lojas.map((l) => l.id)
    );
  } catch (err) {
    $('contagem').textContent = err.message;
    $('content').replaceChildren();
    return;
  }
  $('contagem').textContent = itens.length + ' compromisso(s) no período';
  const linhas = itens
    .map((item) => {
      const periodo =
        formatarDataFuncional(item.inicio) +
        (item.fim !== item.inicio ? ' a ' + formatarDataFuncional(item.fim) : '');
      const horario = item.inicioHora ? item.inicioHora + '–' + item.fimHora : 'Dia inteiro';
      return (
        '<tr><td>' +
        esc(periodo) +
        '<br><small>' +
        esc(horario) +
        '</small></td>' +
        '<td><strong>' +
        esc(item.titulo) +
        '</strong><br><small>' +
        esc(item.tipo) +
        (item.recorrencia ? ' • ' + esc(item.recorrencia) : '') +
        '</small></td>' +
        '<td>' +
        esc(item.nome) +
        '</td><td>' +
        esc(rotuloLoja(item.loja)) +
        '</td>' +
        '<td><button class="sec" data-person="' +
        item.pessoaId +
        '">Abrir ficha</button></td></tr>'
      );
    })
    .join('');
  $('content').innerHTML =
    '<p class="nota">Prévia da agenda interna. Férias, folgas e eventos autorizados são obtidos dos registros da equipe nesta sessão. Informações restritas e observações não são exibidas.</p>' +
    (itens.length
      ? '<div class="table-scroll"><table class="tabela-solicitacoes"><thead><tr>' +
        '<th>Período / horário</th><th>Compromisso</th><th>Colaborador</th><th>Loja</th><th>Ação</th>' +
        '</tr></thead><tbody>' +
        linhas +
        '</tbody></table></div>'
      : '<p class="nota">Nenhum compromisso no período selecionado.</p>');
}

function list() {
  const rows = people.filter(
    (p) =>
      (tab === 'Pessoas cadastradas' || p.setor) &&
      (!store || p.loja === store) &&
      (status === 'todos' || p.ativo === (status === 'ativos')) &&
      (!vinculo ||
        (vinculo === 'usuario'
          ? possuiAtuacaoPortal(p)
          : vinculo === 'somente'
            ? !possuiAtuacaoPortal(p)
            : p[vinculo])) &&
      (p.nome + ' ' + p.chapa).toLowerCase().includes(query.toLowerCase())
  );
  $('contagem').textContent = rows.length + ' registro(s) no filtro';
  $('content').innerHTML =
    '<div class="table-scroll"><table class="tabela-solicitacoes"><thead><tr><th>Nome / chapa</th><th>Loja</th><th>Função</th><th>Vínculos</th><th>Situação</th><th>Ação</th></tr></thead><tbody>' +
    rows
      .map(
        (p) =>
          '<tr><td><strong>' +
          esc(p.nome) +
          '</strong><br><small>' +
          esc(p.chapa) +
          '</small></td><td>' +
          esc(rotuloLoja(p.loja)) +
          '</td><td>' +
          esc(p.funcao) +
          '</td><td>' +
          tags(p) +
          '</td><td><span class="badge colaboradores-situacao" data-situacao="' +
          (p.ativo ? 'Ativo' : 'Inativo') +
          '">' +
          (p.ativo ? 'Ativo' : 'Inativo') +
          '</span></td><td><button class="sec" data-person="' +
          p.id +
          '">Abrir ficha</button></td></tr>'
      )
      .join('') +
    '</tbody></table></div>' +
    (rows.length ? '' : '<p>Nenhuma pessoa encontrada.</p>');
}
function show(html) {
  $('detail').innerHTML = html;
  $('detail').scrollTop = 0;
  if (!$('editor').open) $('editor').showModal();
}
function historicoRegistros(id) {
  const itens = ordenarHistorico(records, id);
  const dataHora = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  });
  const cards = itens
    .map((r) => {
      const periodo =
        formatarDataFuncional(r.data) +
        (r.fim && r.fim !== r.data ? ' a ' + formatarDataFuncional(r.fim) : '');
      const criado =
        r.criadoEm && Number.isFinite(Date.parse(r.criadoEm))
          ? dataHora.format(new Date(r.criadoEm))
          : 'Não informado no exemplo';
      const horario = r.inicioHora ? ' • ' + r.inicioHora + '–' + r.fimHora : '';
      return (
        '<article class="colaboradores-historico-item" data-categoria="' +
        categoriaRegistro(r.tipo) +
        '">' +
        '<header><strong>' +
        esc(r.tipo) +
        '</strong><span class="nota">' +
        esc(periodo + horario) +
        '</span></header>' +
        (r.titulo ? '<p><strong>' + esc(r.titulo) + '</strong></p>' : '') +
        '<p>' +
        esc(r.obs || 'Sem observação.') +
        '</p>' +
        (r.compartilharAgenda
          ? '<p class="nota">Incluído na agenda interna da demonstração.' +
            (resumoRecorrencia(r) ? ' • ' + esc(resumoRecorrencia(r)) : '') +
            '</p>'
          : '') +
        '<p class="nota">Registro: ' +
        esc(criado) +
        '</p></article>'
      );
    })
    .join('');
  return (
    '<div class="colaboradores-historico-topo"><h3>Registros e eventos</h3>' +
    '<span class="nota">' +
    itens.length +
    ' registro(s)</span></div>' +
    (itens.length
      ? '<div class="colaboradores-historico-lista">' + cards + '</div>'
      : '<p class="nota colaboradores-historico-vazio">Nenhum registro ou evento cadastrado.</p>')
  );
}

function atualizarHistoricoFicha(id) {
  const historico = $('historicoFicha');
  if (historico && Number(historico.dataset.pessoa) === id) {
    historico.innerHTML = historicoRegistros(id);
  }
}

function editarCadastro(pessoa, chapa) {
  const existente = Boolean(pessoa);
  const p = pessoa || { chapa, setor: true, ativo: true };
  const historico = existente
    ? '<section class="painel" id="historicoFicha" data-pessoa="' +
      p.id +
      '">' +
      historicoRegistros(p.id) +
      '</section>'
    : '';
  show(
    '<h2>' +
      (existente ? esc(p.nome) : 'Novo cadastro (demonstração)') +
      '</h2>' +
      '<div class="colaboradores-identificacao"><p class="nota">Chapa ' +
      esc(p.chapa) +
      (existente ? ' • ' + esc(rotuloLoja(p.loja)) : ' • Não encontrada na base fictícia') +
      '</p>' +
      (existente
        ? '<div class="colaboradores-identificacao-vinculos"><span class="nota">Vínculos e atuações</span>' +
          tags(p) +
          '</div>'
        : '') +
      '</div>' +
      formularioCadastro(p, lojas, esc, perfis, catalogo.perfisDisponiveis, cargos) +
      (existente
        ? '<div class="actions colaboradores-acoes-ficha"><button class="sec" type="button" id="alterarSituacao">' +
          (p.ativo ? 'Inativar cadastro' : 'Reativar cadastro') +
          '</button>' +
          (p.setor && p.ativo
            ? '<button class="sec" type="button" id="addRecord">Novo registro</button>'
            : '') +
          '</div>'
        : '') +
      historico
  );
  const form = $('personForm');
  ligarFormulario(form, perfis, cargos);
  $('cancelarCadastro').onclick = () => $('editor').close();
  form.onsubmit = (e) => {
    e.preventDefault();
    let dados;
    try {
      dados = lerFormulario(form);
      if (
        !cargos.some((c) => c.nome === dados.funcao) &&
        (!existente || dados.funcao !== p.funcao)
      ) {
        throw Error('Selecione um cargo do catálogo. Cadastre novos cargos na administração.');
      }
      if (existente) Object.assign(p, salvarCadastro(people, p, dados, lojas, perfis));
      else people.push(criarColaborador(people, dados, lojas, perfis));
    } catch (err) {
      $('cadastroMsg').textContent = err.message;
      return;
    }
    $('editor').close();
    tab = existente && p.setor === false ? 'Pessoas cadastradas' : 'Colaboradores';
    if (!existente) tab = dados.setor ? 'Colaboradores' : 'Pessoas cadastradas';
    status = dados.ativo ? 'ativos' : 'inativos';
    query = '';
    store = '';
    vinculo = '';
    render();
  };
  if ($('alterarSituacao'))
    $('alterarSituacao').onclick = () => {
      if (
        !confirm(
          p.ativo
            ? 'Inativar o cadastro geral? Todas as atuações ficam suspensas na demonstração; o histórico permanece.'
            : 'Reativar o cadastro com as finalidades já configuradas?'
        )
      )
        return;
      try {
        Object.assign(p, alterarSituacao(p, !p.ativo));
      } catch (err) {
        $('cadastroMsg').textContent = err.message;
        return;
      }
      $('editor').close();
      status = p.ativo ? 'ativos' : 'inativos';
      query = '';
      store = '';
      vinculo = '';
      render();
    };
  if ($('addRecord')) $('addRecord').onclick = () => recordForm(p.id);
}

function fiche(p) {
  editarCadastro(p, p.chapa);
}

function newPerson() {
  show(
    '<h2>Novo colaborador</h2><p class="nota">Primeiro, confira se a pessoa já existe na base fictícia.</p>' +
      '<form id="lookup"><div class="fields"><label>Chapa<input name="chapa" required maxlength="40" pattern="[A-Za-z0-9]+" autocomplete="off" autocapitalize="characters" placeholder="Informe a chapa"></label></div>' +
      '<div class="dialogAcoes"><button type="submit">Consultar chapa</button></div></form>'
  );
  $('lookup').onsubmit = (e) => {
    e.preventDefault();
    try {
      const chapa = normalizarChapa(new FormData(e.target).get('chapa'));
      const p = localizarPessoa(people, chapa);
      editarCadastro(p, chapa);
    } catch (err) {
      alert(err.message);
    }
  };
}
function recordForm(id) {
  const team = people.filter((p) => p.setor && p.ativo);
  if (!team.length) {
    alert('Nenhum colaborador ativo disponível.');
    return;
  }
  const tipos =
    tab === 'Férias'
      ? ['Férias']
      : tab === 'Folgas'
        ? ['Folga']
        : [...TIPOS_EVENTO, ...TIPOS_OCORRENCIA, ...(id == null ? [] : ['Férias', 'Folga'])];
  const grupos = gruposRegistro(tipos);
  const titulo =
    tab === 'Férias' ? 'Registrar férias' : tab === 'Folgas' ? 'Registrar folga' : 'Novo registro';
  const pessoasDisponiveis = id == null ? team : team.filter((p) => p.id === id);
  if (!pessoasDisponiveis.length) {
    alert('Colaborador não habilitado para registro.');
    return;
  }
  const opcoes = pessoasDisponiveis
    .map(
      (p) =>
        '<option value="' +
        p.id +
        '"' +
        (p.id === id ? ' selected' : '') +
        '>' +
        esc(p.nome) +
        '</option>'
    )
    .join('');
  const janela = $('registroEditor');
  $('registroDetail').innerHTML =
    '<h2>' +
    titulo +
    '</h2><form id="recordForm">' +
    '<div class="fields colaboradores-registro-campos"><label>Colaborador *<select name="id" required>' +
    (id ? '' : '<option value="">Selecione</option>') +
    opcoes +
    '</select></label>' +
    '<label>Categoria *<select name="categoria" required><option value="">Selecione a categoria</option>' +
    grupos.map((g) => '<option value="' + esc(g.id) + '">' + esc(g.nome) + '</option>').join('') +
    '</select></label>' +
    '<label>Tipo *<select name="tipo" required disabled><option value="">Selecione a categoria primeiro</option></select></label>' +
    '<label>Data inicial *<input type="date" name="data" required></label>' +
    '<label>Data final (se aplicável)<input type="date" name="fim"></label></div>' +
    '<fieldset class="escopo51" id="dadosEvento" hidden><legend>Detalhes do evento</legend>' +
    '<label>Título *<input name="titulo" maxlength="120"></label>' +
    '<div class="fields colaboradores-registro-campos"><label>Início (opcional)<input type="time" name="inicioHora"></label>' +
    '<label>Término (opcional)<input type="time" name="fimHora"></label></div>' +
    '<label class="acCheck"><input name="compartilharAgenda" type="checkbox" checked> Incluir na agenda interna do setor</label>' +
    '<div id="recorrenciaEvento" class="fields colaboradores-registro-campos" hidden>' +
    '<label>Frequência<select name="frequencia">' +
    FREQUENCIAS.map(
      ([k, nome]) => '<option value="' + esc(k) + '">' + esc(nome) + '</option>'
    ).join('') +
    '</select></label><label id="repetirAteWrap" hidden>Repetir até (opcional)<input type="date" name="repetirAte"></label></div>' +
    '<p class="nota" id="recorrenciaNota" hidden>Sem data de encerramento, a repetição continua indefinidamente. A data final acima é a duração de cada evento, não o fim da repetição.</p>' +
    '<p class="nota">A agenda interna exibe somente o título, período e identificação do compromisso, sem observações.</p></fieldset>' +
    '<label class="colaboradores-observacao">Observação<textarea name="obs" rows="3" maxlength="500" placeholder="Descreva o registro, sem dados sensíveis reais."></textarea></label>' +
    '<p id="registroMsg" role="status"></p><div class="dialogAcoes colaboradores-rodape-form">' +
    '<button class="sec" id="cancelarRegistro" type="button">Cancelar</button>' +
    '<button type="submit">Salvar registro</button></div></form>';
  $('registroDetail').scrollTop = 0;
  janela.showModal();
  $('cancelarRegistro').onclick = () => janela.close();
  const form = $('recordForm');
  function sincronizarRecorrencia() {
    const visivel =
      !form.elements.compartilharAgenda.disabled && form.elements.compartilharAgenda.checked;
    const repetido = visivel && form.elements.frequencia.value !== 'unica';
    $('recorrenciaEvento').hidden = !visivel;
    form.elements.frequencia.disabled = !visivel;
    $('repetirAteWrap').hidden = !repetido;
    form.elements.repetirAte.disabled = !repetido;
    form.elements.repetirAte.min = form.elements.data.value;
    $('recorrenciaNota').hidden = !repetido;
  }
  form.elements.compartilharAgenda.onchange = sincronizarRecorrencia;
  form.elements.frequencia.onchange = sincronizarRecorrencia;
  form.elements.data.onchange = sincronizarRecorrencia;
  const sincronizarTipo = () => {
    const evento = TIPOS_EVENTO.includes(form.elements.tipo.value);
    const compartilhavel =
      evento && !['Feedback', 'Acompanhamento'].includes(form.elements.tipo.value);
    $('dadosEvento').hidden = !evento;
    for (const nome of ['titulo', 'inicioHora', 'fimHora', 'compartilharAgenda']) {
      form.elements[nome].disabled = !evento;
    }
    form.elements.titulo.required = evento;
    form.elements.compartilharAgenda.disabled = !compartilhavel;
    form.elements.compartilharAgenda.closest('label').hidden = !compartilhavel;
    // O valor marcado por padrão é preservado; controles privados ficam desabilitados.
    sincronizarRecorrencia();
  };
  function sincronizarCategoria() {
    const grupo = grupos.find((g) => g.id === form.elements.categoria.value);
    const select = form.elements.tipo;
    select.replaceChildren(
      new Option(grupo ? 'Selecione o tipo' : 'Selecione a categoria primeiro', '')
    );
    for (const tipo of grupo?.tipos || []) select.add(new Option(tipo, tipo));
    select.disabled = !grupo;
    if (grupo?.tipos.length === 1) select.value = grupo.tipos[0];
    sincronizarTipo();
  }
  form.elements.categoria.onchange = sincronizarCategoria;
  form.elements.tipo.onchange = sincronizarTipo;
  if (grupos.length === 1) form.elements.categoria.value = grupos[0].id;
  sincronizarCategoria();
  $('recordForm').onsubmit = (e) => {
    e.preventDefault();
    let registro;
    try {
      const dados = new FormData(e.target);
      registro = validarRegistro(people, {
        ...Object.fromEntries(dados),
        compartilharAgenda: dados.has('compartilharAgenda'),
      });
      if (id != null && registro.id !== id) throw Error('Colaborador diferente da ficha aberta.');
      registro.criadoEm = new Date().toISOString();
      records.push(registro);
    } catch (err) {
      $('registroMsg').textContent = err.message;
      return;
    }
    atualizarHistoricoFicha(registro.id);
    render();
    janela.close();
  };
}
$('tabs').onclick = (e) => {
  const t = e.target.closest('[data-tab]');
  if (t) {
    tab = t.dataset.tab;
    query = '';
    vinculo = '';
    render();
  }
};
$('content').onclick = (e) => {
  const b = e.target.closest('[data-person]');
  if (b) fiche(people.find((p) => p.id === Number(b.dataset.person)));
};
$('close').onclick = () => $('editor').close();
$('fecharRegistro').onclick = () => $('registroEditor').close();
$('registroEditor').addEventListener('close', () => {
  $('registroDetail').replaceChildren();
  // O diálogo da ficha permanece aberto, com seus campos e alterações em andamento.
  if ($('editor').open && $('addRecord')) $('addRecord').focus({ preventScroll: true });
});
$('origem-lojas').textContent =
  catalogo.origem === 'portal'
    ? 'Lojas selecionáveis: catálogo autorizado recebido do portal.'
    : 'Lojas selecionáveis: catálogo fictício. Abra pelo menu do portal para receber as lojas cadastradas e autorizadas.';
render();
