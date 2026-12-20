import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const get=(p)=>readFileSync(new URL('../'+p,import.meta.url));
const utf=(p)=>get(p).toString('utf8');

test('Manual PDF completo tem catálogo, exemplos e objetos válidos',()=>{
 const pdf=utf('docs/MANUAL-DO-USUARIO.pdf');
 assert.ok(pdf.startsWith('%PDF-1.4\n'));
 assert.match(pdf,/\/Type \/Catalog \/Pages \d+ 0 R/);
 assert.match(pdf,/\/Type \/Pages \/Kids \[/);
 assert.match(pdf,/EXEMPLO DE TELA|EXEMPLO VISUAL/);
 const marker=pdf.match(/startxref\n(\d+)\n%%EOF/);
 assert.ok(marker,'startxref ausente');
 assert.equal(pdf.slice(Number(marker[1]),Number(marker[1])+5),'xref\n');
 const root=Number(pdf.match(/\/Root (\d+) 0 R/)[1]);
 assert.ok(pdf.includes('\n'+root+' 0 obj\n'));
 const ids=[...pdf.matchAll(/^(\d+) 0 obj$/gm)].map(x=>Number(x[1]));
 assert.equal(ids.length,Math.max(...ids));
 const pages=[...pdf.matchAll(/\/Type \/Page \/Parent \d+ 0 R/g)];
 assert.ok(pages.length>=10,'Manual operacional deve ter múltiplas páginas');
});
test('Manual contextual abre PDF local, scripts não são carregados desnecessariamente',()=>{
 const html=utf('index.html'),ajuda=utf('global/js/ajuda-contextual.js');
 assert.ok(html.includes('docs/MANUAL-DO-USUARIO.pdf'));
 assert.ok(ajuda.includes("full.href='docs/MANUAL-DO-USUARIO.pdf'"));
 assert.ok(ajuda.includes('Abrir manual completo em PDF'));
 assert.ok(!ajuda.includes('new Image('));
});
test('Agenda e Colaboradores compartilham visualização compacta de detalhes',()=>{
 const agenda=utf('global/js/administracao/agenda-real.js'),
   equipe=utf('global/js/administracao/equipe-colaboradores.js'),
   reg=utf('global/js/administracao/registros-colaboradores.js'),
   seletor=utf('global/js/administracao/seletor-participantes.js');
 assert.ok(agenda.includes('abrirDetalhesExterno'));
 assert.ok(equipe.includes('detalharEvento'));
 assert.ok(reg.includes('bigmais_exp_agenda_participantes_opcoes_v1'));
 assert.ok(reg.includes('bigmais_exp_evento_criar_com_participantes_v1'));
 assert.ok(seletor.includes('Pesquisar colaborador pelo nome'));
 assert.ok(seletor.includes('partic-chips'));
 assert.ok(seletor.includes('slice(0,4)'));
});
test('RPC de evento + participantes deve operar na mesma transação',()=>{
 const sql=utf('supabase/desenvolvimento/agenda-criar-participantes-v1-20261220.sql');
 assert.ok(sql.includes('bigmais_exp.colaboradores_registro_criar_v1(p_pessoa,p_dados)'));
 assert.ok(sql.includes('INSERT INTO bigmais_exp.agenda_participantes_v1'));
 assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.bigmais_exp_evento_criar_com_participantes_v1'));
 assert.ok(sql.includes("auth.uid() IS NULL"));
 assert.ok(sql.includes("colaboradores_pode_v1('gerenciar_eventos'"));
});
