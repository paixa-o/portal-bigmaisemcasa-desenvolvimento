const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=require('node:path').resolve(__dirname,'..');const html=fs.readFileSync(root+'/entregas/lancamentos-dev.html','utf8');
class E{constructor(tag='div'){this.tag=tag;this.children=[];this.hidden=false;this.disabled=false;this.value='';this.textContent='';this.listeners={};} append(...x){for(const e of x){this.children.push(e);if(this.tag==='select'&&this.children.length===1)this.value=e.value;}}replaceChildren(...x){this.children=[];this.textContent='';this.value='';this.append(...x);}get options(){return this.children;}addEventListener(n,f){this.listeners[n]=f;}reset(){}scrollIntoView(){}fire(n='click'){return this.listeners[n]?.({preventDefault(){}});}}
const els={};for(const m of html.matchAll(/<([\w]+)[^>]*\bid="([^"]+)"[^>]*>/g)){els[m[2]]=new E(m[1]);els[m[2]].hidden=m[0].includes(' hidden');}
const doc=new E();doc.getElementById=id=>{assert.ok(els[id],id);return els[id];};doc.createElement=t=>new E(t);doc.querySelectorAll=()=>[];
const win=new E();let prints=0;win.print=()=>prints++;win.confirm=()=>true;
const base={data:'2026-12-01',loja:'Loja A',chapa:'DEV000001',nome:'DEV Teste João',funcao:'Motorista',tarifa:3,quantidade:25,comissao:75,revisao:'a'.repeat(64),lancadoPor:'DEV Teste Operador',observacao:'Registro fictício de desenvolvimento'};const rows=[...Array.from({length:26},(_,i)=>({...base,id:'r'+i})),{...base,id:'aide',chapa:'DEV000002',nome:'DEV Teste Ana',funcao:'Ajudante',tarifa:1.5,comissao:37.5},{...base,id:'other',loja:'Loja B',data:'2026-11-30'}];
let calls=0;const ctx=vm.createContext({document:doc,window:win,devAuthLer:()=>({token:'a'.repeat(64)}),devAuthPost:async p=>{assert.equal(p.acao,'listarLancamentosDev');calls++;return {sucesso:true,admin:true,lojas:['Loja A','Loja B'],entregadores:[{...base,lojas:['Loja A']},{...rows[26],lojas:['Loja A']},{...base,chapa:'DEV000003',nome:'Outro',lojas:['Loja B']}],lancamentos:rows};},VERSAO_PORTAL:'v4.3.13',performance,setInterval:()=>{},location:{replace(){throw Error('redirect');}}});
vm.runInContext(fs.readFileSync(root+'/global/js/cadastros-dev.js','utf8'),ctx);
for(const f of ['relatorios-dev.js','rh-dev.js','lancamentos-dev.js'])vm.runInContext(fs.readFileSync(root+'/entregas/'+f,'utf8'),ctx);
const $=id=>els[id];let n=0;function t(nome,fn){fn();n++;console.log('OK '+nome);}
setImmediate(()=>{
t('uma consulta e 25 registros na primeira página',()=>{assert.equal(calls,1);assert.equal($('lista').children.length,25);assert.equal($('pagina').textContent,'Página 1 de 2');});
t('segunda página',()=>{$('proxima').fire();assert.equal($('lista').children.length,3);assert.equal($('proxima').disabled,true);});
t('filtro de loja',()=>{$('filtro').value='Loja A';$('filtro').fire('change');assert.equal($('total').textContent,'27 lançamento(s) no filtro');});
t('filtro de função',()=>{$('funcao').value='Ajudante';$('funcao').fire('change');assert.equal($('lista').children.length,1);});
t('prévia e impressão local',()=>{$('gerar-relatorio').fire();assert.equal($('relatorio').hidden,false);assert.equal($('relatorio-itens').children.length,1);$('imprimir').fire();assert.equal(prints,1);});
t('limpar fecha e apaga prévia',()=>{$('limpar').fire();assert.equal($('relatorio').hidden,true);assert.equal($('relatorio-itens').children.length,0);});
t('relatório geral contém todas as páginas',()=>{$('gerar-relatorio').fire();assert.equal($('relatorio-itens').children.length,28);assert.equal($('relatorio-resumo').children.length,2);});
t('período inválido bloqueia relatório',()=>{$('inicio').value='2026-12-02';$('fim').value='2026-12-01';$('fim').fire('change');assert.equal($('gerar-relatorio').disabled,true);assert.notEqual($('erro-filtro').textContent,'');});
t('busca sem acento',()=>{$('limpar').fire();$('busca').value='joao';$('busca').fire('input');assert.equal($('total').textContent,'27 lançamento(s) no filtro');});
t('nenhuma consulta extra nos filtros/relatório',()=>{$('gerar-relatorio').fire();assert.equal(calls,1);});
t('RH abre e filtra competência independente do histórico',()=>{$('abrir-rh').fire();$('rh-mes').value='2026-12';$('rh-mes').fire('change');assert.equal($('rh').hidden,false);assert.match($('rh-status').textContent,/27 lançamento/);assert.equal($('rh-excel').disabled,false);});
t('RH filtra loja e bloqueia exportação sem registros',()=>{$('rh-loja').value='Loja B';$('rh-loja').fire('change');assert.equal($('rh-excel').disabled,true);assert.equal($('rh-corpo').value,'');$('rh-loja').value='Loja A';$('rh-loja').fire('change');assert.match($('rh-corpo').value,/NÃO ENVIAR/);});
t('RH fechar limpa dados',()=>{$('rh-fechar').fire();assert.equal($('rh').hidden,true);assert.equal($('rh-assunto').value,'');assert.equal($('rh-loja').children.length,0);assert.equal(calls,1);$('abrir-rh').fire();$('rh-mes').value='2026-12';$('rh-mes').fire('change');});
t('seletor respeita loja, função e busca',()=>{$('novo').fire();assert.equal($('entregador').options.length,3);$('seletor-funcao').value='Ajudante';$('seletor-funcao').fire('change');assert.equal($('entregador').options.length,2);assert.equal($('entregador').options[1].value,'DEV000002');$('seletor-busca').value='joao';$('seletor-busca').fire('input');assert.equal($('entregador').options.length,1);$('cancelar').fire();assert.equal(calls,1);});
t('ocultar limpa dados e relatório',()=>{doc.hidden=true;doc.fire('visibilitychange');assert.equal($('relatorio').hidden,true);assert.equal($('lista').children.length,0);assert.equal($('relatorio-itens').children.length,0);assert.equal($('rh').hidden,true);assert.equal($('rh-corpo').value,'');});
console.log(`DOM SIMULADO: ${n} testes aprovados.`);
});
