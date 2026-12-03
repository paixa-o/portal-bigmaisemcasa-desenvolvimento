// Testes sem rede e sem acesso a planilhas: node scripts/testar-relatorios-dev.js
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=require('../entregas/relatorios-dev.js');
const base={id:'1',data:'2026-12-01',loja:'Loja A',chapa:'DEV000001',nome:'DEV Teste João',funcao:'Motorista',tarifa:3,quantidade:25,comissao:75};
const r=[base,{...base,id:'2',data:'2026-12-02',quantidade:30,comissao:90},{...base,id:'3',chapa:'DEV000002',nome:'DEV Teste Ana',funcao:'Ajudante',tarifa:1.5,comissao:37.5},{...base,id:'4',data:'2026-11-30',loja:'Loja B',tarifa:4,comissao:100}];
let n=0;function t(nome,fn){fn();n++;console.log('OK '+nome);}
t('período inclusivo',()=>assert.deepEqual(R.filtrar(r,{inicio:'2026-12-01',fim:'2026-12-01'}).map(x=>x.id),['3','1']));
t('intervalo invertido recusado',()=>assert.throws(()=>R.filtrar(r,{inicio:'2026-12-02',fim:'2026-12-01'})));
t('loja',()=>assert.deepEqual(R.filtrar(r,{loja:'Loja B'}).map(x=>x.id),['4']));
t('função',()=>assert.equal(R.filtrar(r,{funcao:'Ajudante'}).length,1));
t('chapa',()=>assert.equal(R.filtrar(r,{chapa:'DEV000001'}).length,3));
t('busca sem acentos e sem distinção de caixa',()=>assert.equal(R.filtrar(r,{busca:' JOAO '}).length,3));
t('busca por chapa',()=>assert.equal(R.filtrar(r,{busca:'000002'}).length,1));
t('combinação de filtros',()=>assert.deepEqual(R.filtrar(r,{loja:'Loja A',chapa:'DEV000001',inicio:'2026-12-02'}).map(x=>x.id),['2']));
t('ordem ascendente/descendente',()=>{assert.equal(R.filtrar(r,{ordem:'ASC'})[0].id,'4');assert.equal(R.filtrar(r)[0].id,'2');});
t('ordenação sem mutação',()=>assert.deepEqual(r.map(x=>x.id),['1','2','3','4']));
t('totais por função sem somar quantidades como entregas únicas',()=>{const s=R.resumir(r);assert.equal(s.motoristas,80);assert.equal(s.ajudantes,25);assert.equal(s.centavos,30250);assert.equal(s.centavosMotoristas,26500);assert.equal(s.centavosAjudantes,3750);});
t('comissão histórica e centavos',()=>{const s=R.resumir([{...base,tarifa:999,comissao:.1},{...base,comissao:.2}]);assert.equal(s.centavos,30);});
t('resumo e datas distintas',()=>{const s=R.resumir([...r,{...base,id:'5'}]);const g=s.grupos.find(g=>g.chapa===base.chapa);assert.equal(g.dias,3);assert.equal(g.quantidade,105);assert.equal(g.centavos,34000);});
t('mesma chapa com função histórica diferente',()=>assert.equal(R.resumir([base,{...base,funcao:'Ajudante'}]).grupos.length,2));
t('período sem dados',()=>{const s=R.resumir(R.filtrar(r,{inicio:'2027-01-01'}));assert.equal(s.centavos,0);assert.equal(s.grupos.length,0);});
t('valores inválidos recusados',()=>{for(const v of [NaN,Infinity,-1,.001,'75'])assert.throws(()=>R.resumir([{...base,comissao:v}]));assert.throws(()=>R.resumir([{...base,quantidade:0}]));});
t('paginação e totais do conjunto inteiro',()=>{const a=Array.from({length:51},(_,i)=>({...base,id:String(i)}));assert.equal(R.paginar(a,1).paginas,6);assert.deepEqual(Array.from({length:6},(_,i)=>R.paginar(a,i+1).itens.length),[10,10,10,10,10,1]);assert.deepEqual(Array.from({length:6},(_,i)=>R.paginar(a,i+1).itens).flat(),a);assert.equal(R.resumir(a).centavos,382500);});
t('22 registros em três páginas sem perda',()=>{const a=Array.from({length:22},(_,i)=>({...base,id:String(i)}));assert.deepEqual([1,2,3].map(p=>R.paginar(a,p).itens.length),[10,10,2]);assert.equal(R.resumir(a).registros,22);});
t('limites da página',()=>{assert.equal(R.paginar([],2).atual,1);assert.equal(R.paginar(r,99).atual,1);assert.equal(R.paginar(r,-1).atual,1);});
t('data brasileira sem conversão de fuso',()=>assert.equal(R.dataBR('2026-12-01'),'01/12/2026'));
t('relatório não usa transporte nem persistência',()=>{const s=fs.readFileSync(path.join(__dirname,'../entregas/relatorios-dev.js'),'utf8');assert.doesNotMatch(s,/\b(fetch|XMLHttpRequest|devAuthPost|localStorage|sessionStorage)\b/);});
t('interface usa apenas DOM textual; impressão local e aviso',()=>{const j=fs.readFileSync(path.join(__dirname,'../entregas/lancamentos-dev.js'),'utf8'),h=fs.readFileSync(path.join(__dirname,'../entregas/lancamentos-dev.html'),'utf8');assert.doesNotMatch(j,/innerHTML|outerHTML|insertAdjacentHTML|window\.open/);assert.match(j,/window\.print\(\)/);assert.match(h,/SEM VALIDADE FINANCEIRA/);assert.match(j,/function ocultar\(\).*fecharRelatorio\(\)/);});
console.log(`RELATÓRIOS DEV: ${n} testes aprovados; sem rede real.`);
