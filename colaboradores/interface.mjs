'use strict';

// Interface da demonstração; nenhum dado real é consultado.

import { people, records } from './dados-demonstracao.mjs';
import { normalizarChapa, localizarPessoa, criarColaborador, salvarCadastro, alterarSituacao, possuiAtuacaoPortal, validarRegistro } from './validacoes.mjs';
import { lerCatalogoLojas } from './catalogo-lojas.mjs';
import { formularioCadastro, ligarFormulario, lerFormulario } from './formulario-cadastro.mjs';

const catalogo = lerCatalogoLojas();
const lojas = catalogo.lojas;
const rotuloLoja = id => lojas.find(l => l.id === id)?.rotulo || 'Loja de demonstração ' + id;
// Concilia apenas a loja dos exemplos fictícios, sem importar colaboradores reais.
for (const p of people) {
  const l = lojas.find(l => l.id === p.loja || Number(l.rotulo.match(/^Loja\s+(\d+)/i)?.[1]) === Number(p.loja));
  if (l) p.loja = l.id;
}

const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let tab='Colaboradores',query='',store='',status='ativos',vinculo='';
const tabs=['Colaboradores','Ocorrências','Férias','Folgas','Pessoas cadastradas'];
function tags(p){return [p.setor?'Colaborador do setor':'Fora do setor',p.motorista?'Motorista':'',possuiAtuacaoPortal(p)?'Usuário do portal':'',p.consulta?'Consulta':'',p.ajudante?'Ajudante':'',p.separacao?'Separação':''].filter(Boolean).map(x=>'<span class="badge colaboradores-vinculo">'+esc(x)+'</span>').join('')}
function render(){
 const team=people.filter(p=>p.setor);
 $('metrics').innerHTML=[['Equipe ativa',team.filter(p=>p.ativo).length],['Motoristas da equipe',team.filter(p=>p.motorista).length],['Férias registradas',records.filter(r=>r.tipo==='Férias'&&team.some(p=>p.id===r.id)).length],['Folgas registradas',records.filter(r=>r.tipo==='Folga'&&team.some(p=>p.id===r.id)).length]].map(([l,n])=>'<div class="painel"><span>'+l+'</span><strong>'+n+'</strong></div>').join('');
 $('tabs').innerHTML=tabs.map(t=>'<button type="button" class="'+(t===tab?'':'sec')+'" data-tab="'+t+'" aria-pressed="'+(t===tab)+'">'+t+'</button>').join('');
 $('titulo-lista').textContent=tab==='Colaboradores'?'Colaboradores do setor':tab;
 const listing=tab==='Colaboradores'||tab==='Pessoas cadastradas';
 $('filters').innerHTML=listing?'<label>Buscar nome ou chapa<input id="search" placeholder="Nome ou chapa"></label><label>Loja<select id="store"><option value="">Todas</option>'+lojas.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.rotulo)+'</option>').join('')+'</select></label><label>Situação<select id="status"><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="todos">Todos</option></select></label><label>Tipo de vínculo<select id="vinculo"><option value="">Todos</option><option value="setor">Colaborador</option><option value="usuario">Usuário do portal</option><option value="somente">Sem acesso operacional</option><option value="motorista">Motorista</option><option value="ajudante">Ajudante</option><option value="consulta">Consulta individual</option><option value="separacao">Separação</option></select></label><button class="primary" id="new">+ Novo colaborador</button>':'<button class="primary" id="record">+ Registrar</button>';
 if(listing){$('search').value=query;$('store').value=store;$('status').value=status;$('vinculo').value=vinculo;$('vinculo').onchange=e=>{vinculo=e.target.value;list()};$('search').oninput=e=>{query=e.target.value;list()};$('store').onchange=e=>{store=e.target.value;list()};$('status').onchange=e=>{status=e.target.value;list()};$('new').onclick=newPerson;list()}
 else{$('record').onclick=()=>recordForm();const rows=records.filter(r=>team.some(p=>p.id===r.id)&&(tab==='Férias'?r.tipo==='Férias':tab==='Folgas'?r.tipo==='Folga':!['Férias','Folga'].includes(r.tipo)));$('contagem').textContent=rows.length+' registro(s)';$('content').innerHTML='<div class="table-scroll"><table class="tabela-solicitacoes"><thead><tr><th>Colaborador</th><th>Tipo</th><th>Data</th><th>Até</th><th>Observação</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(people.find(p=>p.id===r.id).nome)+'</td><td>'+esc(r.tipo)+'</td><td>'+esc(r.data)+'</td><td>'+esc(r.fim||'—')+'</td><td>'+esc(r.obs)+'</td></tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<p>Nenhum registro.</p>')}
}
function list(){const rows=people.filter(p=>(tab==='Pessoas cadastradas'||p.setor)&&(!store||p.loja===store)&&(status==='todos'||p.ativo===(status==='ativos'))&&(!vinculo||(vinculo==='usuario'?possuiAtuacaoPortal(p):vinculo==='somente'?!possuiAtuacaoPortal(p):p[vinculo]))&&(p.nome+' '+p.chapa).toLowerCase().includes(query.toLowerCase()));$('contagem').textContent=rows.length+' registro(s) no filtro';$('content').innerHTML='<div class="table-scroll"><table class="tabela-solicitacoes"><thead><tr><th>Nome / chapa</th><th>Loja</th><th>Função</th><th>Vínculos</th><th>Situação</th><th>Ação</th></tr></thead><tbody>'+rows.map(p=>'<tr><td><strong>'+esc(p.nome)+'</strong><br><small>'+esc(p.chapa)+'</small></td><td>'+esc(rotuloLoja(p.loja))+'</td><td>'+esc(p.funcao)+'</td><td>'+tags(p)+'</td><td><span class="badge colaboradores-situacao" data-situacao="'+(p.ativo?'Ativo':'Inativo')+'">'+(p.ativo?'Ativo':'Inativo')+'</span></td><td><button class="sec" data-person="'+p.id+'">Abrir ficha</button></td></tr>').join('')+'</tbody></table></div>'+(rows.length?'':'<p>Nenhuma pessoa encontrada.</p>')}
function show(html){$('detail').innerHTML=html;if(!$('editor').open)$('editor').showModal()}
function editarCadastro(pessoa, chapa) {
  const existente = Boolean(pessoa);
  const p = pessoa || { chapa, setor: true, ativo: true };
  const historico = existente ? '<h3>Histórico de ocorrências</h3>' +
    records.filter(r => r.id === p.id).map(r => '<p>' + esc(r.data) + ' • ' + esc(r.tipo) + '</p>').join('') : '';
  show('<h2>' + (existente ? esc(p.nome) : 'Novo cadastro (demonstração)') + '</h2>' +
    '<p class="nota">Chapa ' + esc(p.chapa) + (existente ? ' • ' + esc(rotuloLoja(p.loja)) : ' • Não encontrada na base fictícia') + '</p>' +
    (existente ? '<p>' + tags(p) + '</p>' : '') +
    formularioCadastro(p, lojas, esc) +
    (existente ? '<div class="actions"><button class="sec" type="button" id="alterarSituacao">' +
      (p.ativo ? 'Inativar cadastro' : 'Reativar cadastro') + '</button>' +
      (p.setor && p.ativo ? '<button class="sec" type="button" id="addRecord">Registrar ocorrência</button>' : '') +
      '</div>' : '') + historico);
  const form = $('personForm');
  ligarFormulario(form);
  $('cancelarCadastro').onclick = () => $('editor').close();
  form.onsubmit = e => {
    e.preventDefault();
    const dados = lerFormulario(form);
    try {
      if (existente) Object.assign(p, salvarCadastro(people, p, dados, lojas));
      else people.push(criarColaborador(people, dados, lojas));
    } catch (err) {
      $('cadastroMsg').textContent = err.message;
      return;
    }
    $('editor').close();
    tab = existente && p.setor === false ? 'Pessoas cadastradas' : 'Colaboradores';
    if (!existente) tab = dados.setor ? 'Colaboradores' : 'Pessoas cadastradas';
    status = dados.ativo ? 'ativos' : 'inativos';
    query = ''; store = ''; vinculo = '';
    render();
  };
  if ($('alterarSituacao')) $('alterarSituacao').onclick = () => {
    if (!confirm(p.ativo ? 'Inativar o cadastro geral? Todas as atuações ficam suspensas na demonstração; o histórico permanece.' :
      'Reativar o cadastro com as finalidades já configuradas?')) return;
    try { Object.assign(p, alterarSituacao(p, !p.ativo)); }
    catch (err) { $('cadastroMsg').textContent = err.message; return; }
    $('editor').close();
    status = p.ativo ? 'ativos' : 'inativos';
    query = ''; store = ''; vinculo = '';
    render();
  };
  if ($('addRecord')) $('addRecord').onclick = () => recordForm(p.id);
}

function fiche(p) {
  editarCadastro(p, p.chapa);
}

function newPerson() {
  show('<h2>Novo colaborador</h2><p class="nota">Primeiro, confira se a pessoa já existe na base fictícia.</p>' +
    '<form id="lookup"><div class="fields"><label>Chapa<input name="chapa" required maxlength="40"></label></div>' +
    '<div class="dialogAcoes"><button type="submit">Consultar chapa</button></div></form>');
  $('lookup').onsubmit = e => {
    e.preventDefault();
    try {
      const chapa = normalizarChapa(new FormData(e.target).get('chapa'));
      const p = localizarPessoa(people, chapa);
      editarCadastro(p, chapa);
    } catch (err) { alert(err.message); }
  };
}
function recordForm(id){const team=people.filter(p=>p.setor&&p.ativo);if(!team.length)return;show('<h2>Registrar informação funcional</h2><form id="recordForm"><div class="fields"><label>Colaborador<select name="id">'+team.map(p=>'<option value="'+p.id+'" '+(p.id===id?'selected':'')+'>'+esc(p.nome)+'</option>').join('')+'</select></label><label>Tipo<select name="tipo">'+['Falta justificada','Falta injustificada','Atraso','Advertência verbal','Advertência escrita','Atestado','Suspensão','Férias','Folga','Outro'].map(t=>'<option '+((tab==='Férias'&&t==='Férias'||tab==='Folgas'&&t==='Folga')?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label>Data<input type="date" name="data" required></label><label>Até (opcional)<input type="date" name="fim"></label></div><label>Observação<textarea name="obs" maxlength="500"></textarea></label><div class="actions"><button class="primary">Salvar demonstração</button></div></form>');$('recordForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);try { records.push(validarRegistro(people,Object.fromEntries(f))); } catch(err) { alert(err.message); return; }$('editor').close();render()}}
$('tabs').onclick=e=>{const t=e.target.closest('[data-tab]');if(t){tab=t.dataset.tab;query='';vinculo='';render()}};
$('content').onclick=e=>{const b=e.target.closest('[data-person]');if(b)fiche(people.find(p=>p.id===Number(b.dataset.person)))};
$('close').onclick=()=>$('editor').close();
$('origem-lojas').textContent = catalogo.origem === 'portal'
  ? 'Lojas selecionáveis: catálogo autorizado recebido do portal.'
  : 'Lojas selecionáveis: catálogo fictício. Abra pelo menu do portal para receber as lojas cadastradas e autorizadas.';
render();
