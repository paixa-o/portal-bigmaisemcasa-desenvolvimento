import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('service worker aguarda fechamento de clientes e entrega HTML da versão ativa',async()=>{
 const handlers={},scope='https://example.invalid/portal/coletor/',pagina={versao:'antiga'},urls=[];let instalou=false,rede=0;
 const cache={addAll:async a=>{urls.push(...a.map(r=>r.url));assert.ok(a.every(r=>r.cache==='reload'));instalou=true;},match:async u=>String(u).endsWith('/index.html')?pagina:null};
 const self={registration:{scope},location:{origin:new URL(scope).origin},addEventListener:(k,f)=>handlers[k]=f,clients:{claim:async()=>{}},skipWaiting:()=>{throw Error('ativação forçada');}};
 vm.runInNewContext(read('./sw.js'),{self,URL,Request,caches:{open:async()=>cache,keys:async()=>[],delete:async()=>{}},fetch:async()=>{rede++;return {};}});
 let p;handlers.install({waitUntil:v=>p=v});await p;assert.ok(instalou);assert.ok(urls.includes(new URL('./app.mjs?v=55-acougue-dia-vigente',scope).href));assert.ok(urls.includes(new URL('./acougue.css?v=8',scope).href));
 handlers.fetch({request:{method:'GET',mode:'navigate',url:scope},respondWith:v=>p=v});assert.equal(await p,pagina);assert.equal(rede,0);
 let chamou=false;handlers.fetch({request:{method:'POST',mode:'cors',url:scope},respondWith:()=>chamou=true});assert.equal(chamou,false);
 const src=read('./app.mjs');assert.doesNotMatch(src,/\.skipWaiting\(|location\.reload\(|postMessage\(['"]SKIP_WAITING/);assert.match(src,/offline\?\.pendentes\(\)/);assert.match(src,/sessao\?\.designacao/);
});

test('monitoramento do coletor limita dados e só acompanha consulta',()=>{
 const src=read('./app.mjs');assert.match(src,/op === 'coletor_listar' && Date.now\(\)-ultimaMedicao >= 30000/);assert.match(src,/monitor:\{equipamento,revisao:39,pendentes:pendentesMedidos,falha:falhasSnapshot>falhasEnviadas\}/);assert.match(src,/if \(e.erro \|\| !e.rede\) falhasMedidas\+\+/);assert.match(src,/crypto\.randomUUID\(\)/);
});

 test('painel do açougue carrega CSS próprio depois do tema global e mantém versões coerentes',()=>{
 const html=read('./index.html'),sw=read('./sw.js'),css=read('./acougue.css'),app=read('./app.mjs');
 const url='./acougue.css?v=8';assert.ok(html.indexOf(url)>html.indexOf('conforto-visual.css'));assert.ok(sw.includes(url));
 assert.match(css,/\.modo-acougue > main\s*\{[^}]*max-width:\s*1600px/);
 assert.match(css,/grid-template-columns:\s*minmax\(0,2\.2fr\) minmax\(260px,1fr\)/);
 assert.match(css,/button\.acougue-ok\s*\{[^}]*#167447/);assert.match(css,/button\.acougue-falta\s*\{[^}]*#b54038/);
 assert.ok(app.includes('acougue-ui.mjs?v=16-dia-vigente'));assert.ok(sw.includes('acougue-ui.mjs?v=16-dia-vigente'));
 });

 test('máscara de quantidade avulsa mantém três casas em KG e inteiros em UN',async()=>{
 const {mascararQuantidadeAvulsa}=await import('../producao/acougue-gestao.mjs');
 assert.equal(mascararQuantidadeAvulsa('5','KG'),'0,005');assert.equal(mascararQuantidadeAvulsa('50','KG'),'0,050');assert.equal(mascararQuantidadeAvulsa('500','KG'),'0,500');assert.equal(mascararQuantidadeAvulsa('1250','KG'),'1,250');assert.equal(mascararQuantidadeAvulsa('1,250','KG'),'1,250');assert.equal(mascararQuantidadeAvulsa('003','UN'),'3');assert.equal(mascararQuantidadeAvulsa('','KG'),'');
 });

 test('busca do açougue e gestão utiliza debounce e ignora respostas anteriores',()=>{
 const tablet=read('../producao/acougue-ui.mjs'),gestao=read('../producao/acougue-gestao.mjs');
 for(const s of [tablet,gestao]){assert.match(s,/350\)/);assert.match(s,/codigo.value.trim\(\)!==c/);assert.match(s,/clearTimeout/);assert.match(s,/Código de balança/);}
 assert.match(tablet,/v!==revisao/);assert.match(gestao,/v!==revisaoProduto/);
 });

 test('sugestões aguardam autorização registrada pela gestão',()=>{const tablet=read('../producao/acougue-ui.mjs'),gestao=read('../producao/acougue-gestao.mjs');assert.match(tablet,/s\.decisao_cliente==='APROVADA'/);assert.match(tablet,/x\.aguardando_cliente/);assert.match(gestao,/Cliente autorizou/);assert.match(gestao,/Cliente recusou/);assert.match(gestao,/cliente_confirmado:true/);});

 test('fila respeita envio da designação antes de pedido e nome',async()=>{const {filaAcougue}=await import('../producao/acougue-ui.mjs');const item=(d,p,n,t)=>({designacao_id:d,pedido_id:p,descricao:n,item_id:n,designacao_enviada_em:t,departamento:'ACOUGUE',situacao_separacao:'DESIGNADO'});const dados=[item('45','10','A','2026-12-15T12:01:00Z'),item('44','20','Z','2026-12-15T12:00:00Z'),item('44','20','A','2026-12-15T12:00:00Z'),item('44','30','B','2026-12-15T12:00:00Z')];assert.deepEqual(filaAcougue(dados).map(x=>[x.designacao_id,x.pedido_id,x.descricao]),[['44','20','A'],['44','20','Z'],['44','30','B'],['45','10','A']]);});
 test('decisão do cliente não é descartada durante consulta e apresenta retorno persistente',()=>{const s=read('../producao/acougue-gestao.mjs'),f=s.slice(s.indexOf('async function decidir('),s.indexOf('function enviar(i)'));assert.doesNotMatch(f,/\bconfirm\(/);assert.doesNotMatch(f,/\|\|busy\|\|/);assert.match(f,/\+\+versaoConsulta/);assert.match(f,/feedback\.textContent/);assert.match(s,/consulta!==versaoConsulta/);});

 test('alternativa usa quantidade e instruções autorizadas, separadas da falta',()=>{const t=read('../producao/acougue-ui.mjs'),g=read('../producao/acougue-gestao.mjs');assert.match(t,/quantidade_designada:s\.quantidade_autorizada/);assert.match(t,/observacao:s\.observacao_autorizada/);assert.match(t,/decisao_em:i\._sug\.decisao_em/);assert.match(t,/observacao_sugestao/);assert.match(g,/quantidade_autorizada:n,observacao_autorizada:obs\.value\.trim\(\)/);assert.match(g,/Confirmar quantidade e corte/);});

 test('sugestão do açougueiro só exige seleção de produto',()=>{const t=read('../producao/acougue-ui.mjs'),f=t.slice(t.indexOf('  function indisponivel(i)'),t.indexOf('  async function resolver'));assert.doesNotMatch(f,/el\('textarea'\)|qtd\.value/);assert.match(f,/baixar\(i,'0','Indisponível no açougue',s,'',''\)/);});

 test('painel aceita perecíveis de balcão autorizados pelo servidor e encerra apenas designações completas',async()=>{const {filaAcougue,designacoesProntas}=await import('../producao/acougue-ui.mjs');const base={designacao_id:'48',departamento:'PERECIVEIS',painel_preparo:true,canal_inicio:'ACOUGUE',situacao_separacao:'DESIGNADO'};assert.equal(filaAcougue([base,{...base,painel_preparo:false}]).length,1);assert.deepEqual(designacoesProntas([base]),[]);const feito={...base,situacao_separacao:'SEPARADO'};assert.deepEqual(designacoesProntas([feito]),['48']);assert.deepEqual(designacoesProntas([feito,{...feito,aguardando_cliente:true}]),[]);assert.deepEqual(designacoesProntas([{...feito,sugestoes:[{situacao:'PENDENTE'}]}]),[]);assert.deepEqual(designacoesProntas([{...feito,situacao_separacao:'REVISAR'}]),[]);assert.deepEqual(designacoesProntas([{...feito,canal_inicio:'COLETOR'}]),[]);});

 test('resumo diário separa recusas de indisponibilidades e inclui alternativas',async()=>{const {resumoHistoricoAcougue}=await import('../producao/acougue-ui.mjs');assert.deepEqual(resumoHistoricoAcougue([{situacao:'PREPARADO'},{situacao:'PREPARADO',origem:'SUGESTAO'},{situacao:'INDISPONIVEL'},{situacao:'RECUSADA'}]),{preparados:2,faltas:1,recusas:1});});
 test('gestão distingue original, alternativa, espera e falta',async()=>{const {resultadoItemAcougue}=await import('../producao/acougue-gestao.mjs');const base={situacao_separacao:'DIVERGENCIA'};assert.equal(resultadoItemAcougue(base),'falta');assert.equal(resultadoItemAcougue({...base,sugestoes:[{situacao:'PENDENTE',decisao_cliente:'AGUARDANDO'}]}),'cliente');assert.equal(resultadoItemAcougue({...base,sugestoes:[{situacao:'PENDENTE',decisao_cliente:'APROVADA',quantidade_autorizada:1}]}),'liberado');assert.equal(resultadoItemAcougue({...base,sugestoes:[{situacao:'PREPARADO'}]}),'substituido');});

 test('tela cheia do açougue foca o preparo atual e restaura o painel',()=>{const t=read('../producao/acougue-ui.mjs'),css=read('./acougue.css');assert.match(t,/root\.requestFullscreen\(\)/);assert.doesNotMatch(t,/document\.documentElement\.requestFullscreen/);assert.match(t,/root\.classList\.toggle\('acougue-foco',ativo\)/);assert.match(t,/fullscreenchange',mudouTelaCheia/);assert.match(t,/removeEventListener\('fullscreenchange',mudouTelaCheia\)/);assert.match(t,/Sair da tela cheia/);assert.match(css,/\.acougue-foco :is\(\.acougue-lateral,\.acougue-resumo,\.acougue-contador-nota,\.acougue-sugestoes\) \{ display:none/);assert.match(css,/\.acougue-foco \.acougue-layout\s*\{\s*grid-template-columns:minmax\(0,1fr\)/);assert.match(css,/\.acougue-foco \.acougue-peso \{ justify-content:center/);});

 test('metadados e preços do preparo não têm fundo branco isolado',()=>{const css=read('./acougue.css');assert.match(css,/\.acougue-atual :is\(\.acougue-meta,\.acougue-precos\) \.acougue-dado > :is\(span,strong\) \{\s*background: transparent/);});

 test('período do açougue usa previsão local e preserva consulta de outros dias',async()=>{const {noPeriodoAcougue,faixaPeriodoAcougue}=await import('../producao/acougue-periodo.mjs');const agora=new Date('2026-12-16T01:00:00Z');assert.deepEqual(faixaPeriodoAcougue('hoje_amanha',agora),['2026-12-15','2026-12-16']);for(const dia of ['2026-12-15','2026-12-16'])assert.ok(noPeriodoAcougue({data_prevista:dia},'hoje_amanha',agora));assert.equal(noPeriodoAcougue({data_prevista:'2026-12-14'},'hoje_amanha',agora),false);assert.ok(noPeriodoAcougue({data_prevista:'2026-12-14'},'ontem',agora));assert.ok(noPeriodoAcougue({},'todos',agora));assert.equal(noPeriodoAcougue({},'hoje',agora),false);const t=read('../producao/acougue-ui.mjs');assert.match(t,/designacoesProntas\(rows\)/);assert.match(t,/filaAcougue\(rows\.filter\(recorte\)\)/);});
 test('atalho do tablet é local e aba açougue precede acesso ao coletor',()=>{const html=read('../index.html'),g=read('../producao/acougue-gestao.mjs');assert.ok(html.indexOf('id="producaoAcougueGestao"')<html.indexOf('id="producaoColetorAcesso"'));assert.match(g,/coletor\/index\.html\?modo=acougue/);assert.match(g,/acesso-acougue-qr\.svg/);assert.match(g,/clipboard\.writeText/);assert.match(read('./acesso-acougue-qr.svg'),/viewBox="0 0 49 49"/);});

 test('hoje é o período inicial do açougue e limpar restaura hoje',async()=>{const {faixaPeriodoAcougue,opcoesPeriodoAcougue}=await import('../producao/acougue-periodo.mjs');const agora=new Date('2026-12-16T01:00:00Z');assert.deepEqual(faixaPeriodoAcougue(undefined,agora),['2026-12-15','2026-12-15']);assert.equal(opcoesPeriodoAcougue[0][0],'hoje');assert.match(read('../producao/acougue-gestao.mjs'),/periodo\.value='hoje'/);assert.match(read('../producao/acougue-ui.mjs'),/noPeriodoAcougue\(i,'hoje'\)/);assert.match(read('../producao/acougue-gestao.mjs'),/periodo\.value='hoje';carregar\(\)/);});
 test('acesso ao painel usa botão e abertura segura em nova guia',()=>{const g=read('../producao/acougue-gestao.mjs');assert.match(g,/window\.open\(urlPainel,'_blank','noopener,noreferrer'\)/);assert.match(g,/const acesso=botaoAbrirPainel\('Abrir painel'\)/);assert.match(g,/const abrir=botaoAbrirPainel\('Abrir painel'\)/);});

 test('tablet sem seletor de datas filtra originais, alternativas e avulsas pelo dia vigente',()=>{const t=read('../producao/acougue-ui.mjs'),g=read('../producao/acougue-gestao.mjs');assert.match(t,/const recorte=i=>noPeriodoAcougue\(i,'hoje'\)/);assert.doesNotMatch(t,/periodo\.value|periodo\.onchange|opcoesPeriodoAcougue|acougue-periodo'\)/);assert.match(t,/filaAcougue\(rows\.filter\(recorte\)\)/);assert.match(t,/const alternativas=rows\.filter\(recorte\)/);assert.match(t,/const livres=avulsas\.filter\(recorte\)/);assert.match(t,/designacoesProntas\(rows\)/);assert.match(t,/data\.type='date'/);assert.match(g,/periodo\.value='hoje'/);});
