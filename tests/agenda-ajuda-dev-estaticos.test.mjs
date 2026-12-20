import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const get=(f)=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const agenda=get('global/js/administracao/agenda-real.js');
const migracao=get('supabase/desenvolvimento/agenda-participantes-v1-20261220.sql');
const recorr=get('supabase/desenvolvimento/agenda-participantes-recorrentes-v1-20261220.sql');
const novidades=get('global/js/novidades-portal.js');

test('Agenda mantém edição existente e mostra detalhes em leitura',()=>{
  assert.match(agenda,/portalTabelaAgendaReal\(itens, lojas, editar, detalhar\)/);
  assert.match(agenda,/detalhes\.textContent = 'Detalhes'/);
  assert.match(agenda,/bigmais_exp_agenda_evento_alterar_v1/);
  assert.match(agenda,/bigmais_exp_agenda_participantes_v1/);
});

test('Colaborador principal é mantido; escrita por permissão e revisão',()=>{
  assert.match(migracao,/v_evento\.pessoa_id/);
  assert.match(migracao,/colaboradores_pode_v1\('gerenciar_eventos'/);
  assert.match(migracao,/agenda_revisao IS DISTINCT FROM p_revisao/);
  assert.match(migracao,/ALTER TABLE bigmais_exp\.agenda_participantes_v1 ENABLE ROW LEVEL SECURITY/);
  assert.match(migracao,/REVOKE ALL ON bigmais_exp\.agenda_participantes_v1 FROM PUBLIC,anon,authenticated/);
  assert.match(recorr,/repetir_ate/);
});

test('Ajuda não carrega imagens de demonstração automaticamente',()=>{
  const ajuda=get('global/js/ajuda-contextual.js');
  assert.match(ajuda,/portalManualAjuda/);
  assert.match(ajuda,/portal-ajuda-contextual/);
  assert.doesNotMatch(ajuda,/new Image\(|<img|fetch\(/);
});

test('Novidades globais ficam no início e notícias internas são filtradas',()=>{
  assert.match(novidades,/blocosAtuais/);
  assert.match(novidades,/if\(modulo\(\)==='home'\)return comunicado\.blocos/);
  assert.match(novidades,/Novidades desta página/);
});

test('A classificação usa datas e prioriza atuais e futuros',()=>{
  const col=get('global/js/administracao/equipe-colaboradores.js');
  assert.match(col,/const classe=x=>x\.fim<hoje\?2:x\.inicio<=hoje\?0:1/);
  assert.match(col,/const ordem=x=>x\.fim<hoje\?2:x\.inicio<=hoje\?0:1/);
});
